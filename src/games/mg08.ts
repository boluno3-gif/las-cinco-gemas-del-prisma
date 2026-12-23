// MG08 «Dale vida al salto» · Titiritero (C08) · plantilla T05 «Línea de tiempo».
// Tres poses en una línea de tiempo, dos marcadores de ritmo y un interruptor de
// aplastamiento. Calidad = 50·(poses en su hueco / 3) + 35·ritmo + 15·aplastar.
import type { GameEnv, GameFactory, MiniGame } from './types';
import type { SkinId, GemId } from '../content/story';
import { h, btn, board, singlePointer, sleep, demoHand, clamp, round1 } from './common';
import { PAL, rect, disc } from '../art/pixel';
import { drawGuardian, drawHero, drawGem, drawPrism, drawVillager } from '../art/sprites';

type Ctx = CanvasRenderingContext2D;

const CSS = `
.mg08-root { gap: 8px; }
.mg08-note { min-height: 22px; text-align: center; font: 600 16px/22px var(--font); color: var(--text-secondary); }
.mg08-slots { display: flex; gap: 8px; }
.mg08-slot { flex: 1; height: 64px; cursor: pointer; position: relative; flex-direction: column; gap: 0; padding: 2px 4px; text-align: center; }
.mg08-slot.mg08-filled { border-style: solid; border-color: var(--paper-shadow); background: var(--paper); color: var(--text-ink); }
.mg08-slot.mg08-active { border-color: var(--cyan); box-shadow: 0 0 0 3px var(--cyan); }
.mg08-slot .mg08-ghost { font: 600 12px/14px var(--font); color: var(--cyan); }
.mg08-slot.mg08-filled .mg08-ghost { color: #2A6A70; }
.mg08-slotnum { position: absolute; top: 2px; left: 6px; font: 800 12px/1 var(--font); opacity: .8; }
.mg08-tray { display: flex; gap: 8px; justify-content: center; }
.mg08-card { flex: 1; height: 64px; flex-direction: row; gap: 6px; font-size: 15px; line-height: 18px; }
.mg08-card canvas { flex: none; }
.mg08-ctl { display: flex; gap: 6px; }
.mg08-ctl .mg-btn { padding: 0 8px; font-size: 15px; line-height: 18px; }
.mg08-arrow { width: 64px; }
.mg08-mk { width: 96px; }
.mg08-sq { width: 116px; }
.mg08-play { flex: 1; }
`;

function injectCss(id: string, css: string) {
  if (document.getElementById(id)) return;
  const s = document.createElement('style');
  s.id = id;
  s.textContent = css;
  document.head.appendChild(s);
}

interface SkinDef { poses: [string, string, string]; who: string; trayOrder: number[] }
const SKINS: Record<SkinId, SkinDef> = {
  a: { poses: ['Se agacha', 'Recoge la gema', 'La entrega'], who: 'el guardián', trayOrder: [2, 0, 1] },
  b: { poses: ['Se prepara', 'Salta', 'Aterriza'], who: 'el salto', trayOrder: [1, 2, 0] },
  final: { poses: ['Se elevan', 'Giran', 'Encajan'], who: 'la danza', trayOrder: [2, 0, 1] },
};

/** Ejemplo: preparación 42 %, acción 28 %, aplastar activado. */
const EXAMPLE = { m1: 0.42, m2: 0.70 };
const GEMS: GemId[] = ['amber', 'emerald', 'turquoise', 'ruby', 'sapphire'];
const GEM_FILL: Record<GemId, string> = { amber: PAL.gemAmber, emerald: PAL.gemEmerald, turquoise: PAL.gemTurquoise, ruby: PAL.gemRuby, sapphire: PAL.gemSapphire };

/** f = 1 dentro del rango; baja linealmente hasta 0 a 20 puntos porcentuales fuera. */
export function rangeScore(v: number, lo: number, hi: number): number {
  if (v >= lo - 1e-9 && v <= hi + 1e-9) return 1;
  const d = v < lo ? lo - v : v - hi;
  return Math.max(0, 1 - d / 0.2);
}

export function rhythmScore(m1: number, m2: number): number {
  return (rangeScore(m1, 0.35, 0.5) + rangeScore(m2 - m1, 0.2, 0.35)) / 2;
}

export function scoreMg08(slots: (number | null)[], m1: number, m2: number, squash: boolean): number {
  const correct = slots.filter((p, i) => p === i).length;
  return clamp(round1(50 * (correct / 3) + 35 * rhythmScore(m1, m2) + (squash ? 15 : 0)), 0, 100);
}

const ease = (u: number) => u * u * (3 - 2 * u);
const r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * Dibuja la pose `pose` en su avance local `u` (0..1) con los pies en (cx, baseY).
 * `s` es la escala general y `sq` el factor de aplastamiento vertical (1 = nada).
 */
function drawPose(ctx: Ctx, skin: SkinId, env: GameEnv, pose: number | null, u: number, cx: number, baseY: number, s: number, sq: number) {
  const squashed = (w: number, hgt: number, sy: number, x: number, draw: () => void) => {
    ctx.save();
    ctx.translate(x, baseY);
    const sx = 1 + (1 - sy) * 0.6;
    ctx.scale(sx, sy);
    ctx.translate(-w / 2, -hgt);
    draw();
    ctx.restore();
  };
  // Suelo
  rect(ctx, cx - 110 * s, baseY, 220 * s, Math.max(2, 3 * s), skin === 'a' ? '#3A2E5E' : skin === 'b' ? PAL.grassDark : '#3A2E5E');
  if (pose === null) {
    ctx.globalAlpha = 0.35;
    if (skin === 'a') squashed(34 * 2 * s, 39 * 2 * s, 1, cx, () => drawGuardian(ctx, 0, 0, 2 * s));
    else if (skin === 'b') squashed(16 * 2.5 * s, 24 * 2.5 * s, 1, cx, () => drawHero(ctx, env.hero, 0, 0, 2.5 * s));
    else for (let i = 0; i < 5; i++) drawGem(ctx, GEMS[i], cx + (i - 2) * 34 * s, baseY - 8 * s, 7 * s);
    ctx.globalAlpha = 1;
    return;
  }
  const e = ease(clamp(u, 0, 1));
  if (skin === 'a') {
    const gw = 34 * 2 * s, gh = 39 * 2 * s;
    let sy = 1, lean = 0, gemX = cx + 44 * s, gemY = baseY - 6 * s, showHero = false;
    if (pose === 0) { sy = 1 - 0.25 * e; }
    else if (pose === 1) { sy = 0.75 + 0.25 * e; gemX = cx + 38 * s; gemY = baseY - (6 + 40 * e) * s; }
    else { lean = 8 * e * s; gemX = cx + (38 + 34 * e) * s; gemY = baseY - 46 * s; showHero = true; }
    squashed(gw, gh, sy * sq, cx + lean, () => drawGuardian(ctx, 0, 0, 2 * s, pose === 2 && u > 0.6));
    if (showHero) drawHero(ctx, env.hero, cx + 78 * s, baseY - 24 * 2 * s, 2 * s, u > 0.7 ? 'cheer' : 'idle', true);
    drawGem(ctx, 'turquoise', gemX, gemY, 6 * s);
  } else if (skin === 'b') {
    const hw = 16 * 2.5 * s, hh = 24 * 2.5 * s;
    const x0 = cx - 70 * s, x1 = cx + 70 * s;
    if (pose === 0) squashed(hw, hh, (1 - 0.25 * e) * sq, x0, () => drawHero(ctx, env.hero, 0, 0, 2.5 * s, 'idle'));
    else if (pose === 1) {
      const x = x0 + (x1 - x0) * u;
      const lift = Math.sin(Math.PI * u) * 46 * s;
      ctx.save();
      ctx.translate(0, -lift);
      squashed(hw, hh, (1 + 0.1 * Math.sin(Math.PI * u)) * sq, x, () => drawHero(ctx, env.hero, 0, 0, 2.5 * s, 'cheer'));
      ctx.restore();
      ctx.globalAlpha = 0.5;
      for (let k = 1; k <= 3; k++) {
        const uu = Math.max(0, u - k * 0.08);
        disc(ctx, x0 + (x1 - x0) * uu, baseY - Math.sin(Math.PI * uu) * 46 * s - 2 * s, Math.max(1, 2 * s), PAL.amber);
      }
      ctx.globalAlpha = 1;
    } else {
      squashed(hw, hh, sq, x1, () => drawHero(ctx, env.hero, 0, 0, 2.5 * s, 'idle'));
      if (u < 0.5) {
        ctx.globalAlpha = 1 - u * 2;
        disc(ctx, x1 - 18 * s, baseY - 3 * s, Math.max(1, 4 * s), PAL.paper);
        disc(ctx, x1 + 18 * s, baseY - 3 * s, Math.max(1, 4 * s), PAL.paper);
        ctx.globalAlpha = 1;
      }
    }
  } else {
    const pcx = cx, pcy = baseY - 62 * s;
    drawPrism(ctx, pcx, pcy, 16 * s, pose === 2 && u > 0.85 ? 'shining' : 'broken', u);
    for (let i = 0; i < 5; i++) {
      let gx: number, gy: number;
      if (pose === 0) { gx = cx + (i - 2) * 34 * s; gy = baseY - (8 + 34 * e) * s; }
      else if (pose === 1) {
        const a = u * Math.PI * 2 + (i * Math.PI * 2) / 5 - Math.PI / 2;
        gx = pcx + Math.cos(a) * 62 * s; gy = pcy + Math.sin(a) * 34 * s;
      } else {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        const rr = 1 - e;
        gx = pcx + Math.cos(a) * (62 * rr + 22 * e) * s; gy = pcy + Math.sin(a) * (34 * rr + 22 * e) * s;
      }
      ctx.save();
      ctx.translate(gx, gy);
      ctx.scale(1 + (1 - sq) * 0.6, sq);
      drawGem(ctx, GEMS[i], 0, 0, 7 * s);
      ctx.restore();
    }
  }
}

/** Golpe de aplastamiento al empezar la última pose. */
const squashBump = (u: number) => 1 - 0.22 * Math.sin(Math.PI * clamp(u / 0.35, 0, 1));

export const create: GameFactory = (env): MiniGame => {
  injectCss('mg08-css', CSS);
  const skin = SKINS[env.skin];
  const root = h('div', 'mg-root mg08-root');

  // ─── Estado ───
  let slots: (number | null)[] = [null, null, null];
  let m1 = 0.33, m2 = 0.66;
  let squash = false;
  let selectedCard: number | null = null;   // pose seleccionada (desde bandeja o hueco)
  let selectedFrom: number | null = null;   // hueco de origen si viene de un hueco
  let activeMarker: 1 | 2 = 1;
  let ghost = false;
  let playing = false;
  let playHead = -1;                         // 0..1 durante la reproducción
  let highlight = -1;                        // fotograma resaltado (movimiento reducido)
  let destroyed = false;
  let raf = 0;
  let audience = false;

  // ─── Escenario ───
  const stage = board(472, 150);
  root.appendChild(stage.canvas);
  const note = h('div', 'mg08-note', '');
  root.appendChild(note);

  // ─── Línea de tiempo con marcadores ───
  const tl = board(472, 56);
  root.appendChild(tl.canvas);
  const X0 = 18, X1 = 454;
  const toX = (f: number) => X0 + (X1 - X0) * f;
  const toF = (x: number) => (x - X0) / (X1 - X0);

  // ─── Huecos ───
  const slotRow = h('div', 'mg08-slots');
  const slotEls = [0, 1, 2].map((i) => {
    const b = h('button', 'mg-slot mg08-slot', undefined, { type: 'button' });
    b.addEventListener('click', () => onSlot(i));
    slotRow.appendChild(b);
    return b;
  });
  root.appendChild(slotRow);

  // ─── Bandeja ───
  const tray = h('div', 'mg08-tray');
  const cardEls: HTMLButtonElement[] = [];
  for (const p of skin.trayOrder) {
    const b = h('button', 'mg-piece mg08-card', undefined, { type: 'button', 'aria-label': skin.poses[p] });
    const th = board(44, 44, 2, '');
    drawThumb(th.ctx, p);
    b.appendChild(th.canvas);
    b.appendChild(h('span', '', skin.poses[p]));
    b.addEventListener('click', () => onCard(p));
    cardEls[p] = b;
    tray.appendChild(b);
  }
  root.appendChild(tray);

  // ─── Controles ───
  const ctl = h('div', 'mg08-ctl');
  const left = btn('◀', () => nudge(-0.05), env, 'mg-btn mg08-arrow', 'Mover el marcador a la izquierda');
  const mk = btn('Marcador 1', () => { if (playing) return; activeMarker = activeMarker === 1 ? 2 : 1; env.sfx('UI_SELECT'); render(); }, env, 'mg-btn mg08-mk');
  const right = btn('▶', () => nudge(0.05), env, 'mg-btn mg08-arrow', 'Mover el marcador a la derecha');
  const sq = btn('Aplastar al aterrizar', () => { if (playing) return; squash = !squash; env.sfx('UI_SELECT'); render(); }, env, 'mg-btn mg08-sq');
  sq.setAttribute('aria-pressed', 'false');
  const play = btn('▶ Reproducir', () => { void preview(); }, env, 'mg-btn primary mg08-play');
  ctl.append(left, mk, right, sq, play);
  root.appendChild(ctl);

  function drawThumb(c: Ctx, p: number) {
    if (env.skin === 'a') drawPose(c, 'a', env, p, 0.8, 18, 42, 0.42, 1);
    else if (env.skin === 'b') {
      // Miniatura centrada: la pose de salto se dibuja en mitad del arco.
      drawPose(c, 'b', env, p, p === 1 ? 0.5 : 0.8, p === 0 ? 22 + 70 * 0.45 : p === 2 ? 22 - 70 * 0.45 : 22, 42, 0.45, 1);
    } else drawPose(c, 'final', env, p, 0.7, 22, 46, 0.3, 1);
  }

  // ─── Lógica ───
  function onCard(p: number) {
    if (playing) return;
    const inSlot = slots.indexOf(p);
    if (selectedCard === p) { selectedCard = null; selectedFrom = null; render(); return; }
    selectedCard = p;
    selectedFrom = inSlot >= 0 ? inSlot : null;
    env.sfx('UI_SELECT');
    render();
  }

  function onSlot(i: number) {
    if (playing) return;
    env.activity();
    if (selectedCard === null) {
      if (slots[i] !== null) { selectedCard = slots[i]; selectedFrom = i; env.sfx('UI_SELECT'); render(); }
      else { note.textContent = 'Primero toca una carta de la bandeja.'; }
      return;
    }
    const p = selectedCard;
    const prev = slots[i];
    const from = slots.indexOf(p);
    if (from >= 0) slots[from] = null;
    if (prev !== null && prev !== p && from >= 0) slots[from] = prev; // intercambio entre huecos
    slots[i] = p;
    selectedCard = null;
    selectedFrom = null;
    env.sfx('PIECE_PLACE');
    render();
  }

  function setMarker(which: 1 | 2, f: number) {
    f = Math.round(f * 100) / 100;
    if (which === 1) m1 = r2(clamp(f, 0.1, m2 - 0.1));
    else m2 = r2(clamp(f, m1 + 0.1, 0.9));
  }

  function nudge(d: number) {
    if (playing) return;
    setMarker(activeMarker, (activeMarker === 1 ? m1 : m2) + d);
    env.sfx('UI_SELECT');
    render();
  }

  let dragging: 1 | 2 | null = null;
  singlePointer(tl.canvas, {
    down: (e) => {
      if (playing) return;
      env.activity();
      const p = tl.toLocal(e);
      const d1 = Math.abs(p.x - toX(m1)), d2 = Math.abs(p.x - toX(m2));
      dragging = d1 <= d2 ? 1 : 2;
      activeMarker = dragging;
      setMarker(dragging, toF(p.x));
      render();
    },
    move: (e) => { if (dragging === null || playing) return; setMarker(dragging, toF(tl.toLocal(e).x)); render(); },
    up: () => { if (dragging !== null) { dragging = null; env.activity(); env.sfx('UI_SELECT'); } },
    cancel: () => { dragging = null; },
  });

  function rhythmWords(): string {
    if (slots.some((p) => p === null)) return 'Toca una carta y luego un hueco de la línea de tiempo.';
    const prep = m1, act = m2 - m1;
    if (prep < 0.35 - 1e-9) return 'La preparación es muy corta: arrastra el marcador 1 a la derecha.';
    if (prep > 0.5 + 1e-9) return 'La preparación dura demasiado: acerca el marcador 1.';
    if (act < 0.2 - 1e-9) return 'La acción va muy deprisa: separa los marcadores.';
    if (act > 0.35 + 1e-9) return 'La acción se hace lenta: junta un poco los marcadores.';
    return squash ? '¡El ritmo se siente muy vivo!' : 'El ritmo se siente bien. ¿Y si aplasta al llegar?';
  }

  // ─── Dibujo ───
  function segAt(f: number): { k: number; u: number } {
    if (f < m1) return { k: 0, u: f / m1 };
    if (f < m2) return { k: 1, u: (f - m1) / (m2 - m1) };
    return { k: 2, u: (f - m2) / (1 - m2) };
  }

  function drawStage() {
    const c = stage.ctx;
    stage.clear();
    // Fondo según ambientación
    if (env.skin === 'a') { rect(c, 0, 0, 472, 150, '#1E1838'); rect(c, 0, 0, 472, 6, '#8A3A4A'); rect(c, 0, 144, 472, 6, '#8A3A4A'); c.globalAlpha = 0.15; disc(c, 236, 70, 70, PAL.amber); c.globalAlpha = 1; }
    else if (env.skin === 'b') { rect(c, 0, 0, 472, 150, '#24305C'); rect(c, 0, 100, 472, 50, '#2E3E6E'); }
    else { rect(c, 0, 0, 472, 150, '#1A1236'); }
    if (playing && !env.reducedMotion && playHead >= 0) {
      const { k, u } = segAt(playHead);
      const big = audience ? 1.15 : 1;
      drawPose(c, env.skin, env, slots[k], u, 236, 138, big, k === 2 && squash ? squashBump(u) : 1);
      if (audience) drawAudience(c);
      return;
    }
    // Fotogramas numerados
    for (let k = 0; k < 3; k++) {
      const x = 4 + k * 156;
      c.fillStyle = highlight === k ? 'rgba(77,221,224,.18)' : 'rgba(255,255,255,.04)';
      c.fillRect(x, 4, 152, 142);
      c.strokeStyle = highlight === k ? PAL.cyan : '#3A2E5E';
      c.lineWidth = 2;
      c.strokeRect(x + 1, 5, 150, 140);
      const u = k === 2 && squash ? 0.15 : 0.85;
      const sqf = k === 2 && squash ? squashBump(0.15) : 1;
      c.save();
      c.beginPath(); c.rect(x + 2, 6, 148, 138); c.clip();
      const cxk = env.skin === 'b' ? x + 76 + (slots[k] === 0 ? 70 * 0.62 : slots[k] === 2 ? -70 * 0.62 : 0) : x + 76;
      drawPose(c, env.skin, env, slots[k], slots[k] === 1 && env.skin === 'b' ? 0.5 : u, cxk, 136, 0.62, sqf);
      c.restore();
      c.fillStyle = PAL.gold;
      c.font = '800 16px sans-serif';
      c.fillText(String(k + 1), x + 8, 24);
      if (k === 2 && squash && slots[k] !== null) {
        c.strokeStyle = PAL.light; c.lineWidth = 2;
        for (const dx of [-30, 30]) { c.beginPath(); c.moveTo(x + 76 + dx, 132); c.lineTo(x + 76 + dx * 1.4, 126); c.stroke(); }
      }
    }
    if (audience) drawAudience(c);
  }

  function drawAudience(c: Ctx) {
    for (let i = 0; i < 4; i++) {
      const x = i < 2 ? 6 + i * 30 : 410 + (i - 2) * 30;
      drawVillager(c, i, x, 104, 1.6, true);
    }
    c.fillStyle = PAL.gold;
    c.font = '800 18px sans-serif';
    c.fillText('¡Bravo!', 30, 30);
    c.fillText('¡Bravo!', 380, 30);
  }

  function drawTimeline() {
    const c = tl.ctx;
    tl.clear();
    const cols = [PAL.gold, PAL.cyan, PAL.coral];
    const bounds = [0, m1, m2, 1];
    for (let k = 0; k < 3; k++) {
      const xa = toX(bounds[k]), xb = toX(bounds[k + 1]);
      c.fillStyle = slots[k] === null ? '#3A2E5E' : cols[k];
      c.globalAlpha = slots[k] === null ? 1 : 0.85;
      c.fillRect(xa + 1, 16, xb - xa - 2, 24);
      c.globalAlpha = 1;
      c.fillStyle = slots[k] === null ? PAL.secondary : PAL.ink;
      c.font = '800 14px sans-serif';
      c.fillText(String(k + 1), (xa + xb) / 2 - 4, 33);
    }
    if (ghost) {
      c.setLineDash([4, 3]);
      c.strokeStyle = PAL.cyan; c.lineWidth = 2;
      for (const f of [EXAMPLE.m1, EXAMPLE.m2]) { c.beginPath(); c.moveTo(toX(f), 4); c.lineTo(toX(f), 52); c.stroke(); }
      c.setLineDash([]);
    }
    for (const which of [1, 2] as const) {
      const x = toX(which === 1 ? m1 : m2);
      const on = activeMarker === which;
      c.fillStyle = on ? PAL.light : PAL.lilac;
      c.fillRect(x - 2, 8, 4, 40);
      c.beginPath(); c.arc(x, 48, on ? 8 : 6, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.moveTo(x - 8, 2); c.lineTo(x + 8, 2); c.lineTo(x, 12); c.closePath(); c.fill();
    }
    if (playing && playHead >= 0) { c.fillStyle = PAL.white; c.fillRect(toX(playHead) - 1, 10, 2, 36); }
  }

  function render() {
    slotEls.forEach((el, i) => {
      el.textContent = '';
      el.appendChild(h('span', 'mg08-slotnum', String(i + 1)));
      const p = slots[i];
      el.appendChild(h('span', '', p === null ? (i === 0 ? 'Inicio' : i === 1 ? 'Medio' : 'Final') : skin.poses[p]));
      if (ghost) el.appendChild(h('span', 'mg08-ghost', `Ejemplo: ${skin.poses[i]}`));
      el.classList.toggle('mg08-filled', p !== null);
      el.classList.toggle('compatible', selectedCard !== null);
      el.classList.toggle('mg08-active', selectedFrom === i);
      el.setAttribute('aria-label', `Hueco ${i + 1}: ${p === null ? 'vacío' : skin.poses[p]}`);
    });
    for (let p = 0; p < 3; p++) {
      cardEls[p].classList.toggle('selected', selectedCard === p);
      cardEls[p].classList.toggle('used', slots.includes(p) && selectedCard !== p);
    }
    mk.textContent = `Marcador ${activeMarker}`;
    sq.classList.toggle('on', squash);
    sq.classList.toggle('mg-ghost', ghost && !squash);
    sq.setAttribute('aria-pressed', String(squash));
    play.disabled = playing;
    note.textContent = rhythmWords();
    drawStage();
    drawTimeline();
  }

  async function runPlayback(totalMs: number, signal?: { skipped: boolean }) {
    if (env.reducedMotion) {
      for (let k = 0; k < 3; k++) {
        if (signal?.skipped || destroyed) break;
        highlight = k; render();
        await sleep(Math.max(250, totalMs * (k === 0 ? m1 : k === 1 ? m2 - m1 : 1 - m2) * 1.5), signal);
      }
      highlight = -1;
      return;
    }
    await new Promise<void>((res) => {
      const start = performance.now();
      const tick = () => {
        if (destroyed) return res();
        const f = Math.min(1, (performance.now() - start) / totalMs);
        playHead = signal?.skipped ? 1 : f;
        drawStage(); drawTimeline();
        if (f >= 1 || signal?.skipped) res(); else raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    await sleep(350, signal);
    playHead = -1;
  }

  async function preview() {
    if (playing) return;
    playing = true;
    env.sfx('PREVIEW_START');
    render();
    await runPlayback(1200);
    playing = false;
    if (destroyed) return;
    render();
    const placed = slots.every((p) => p !== null);
    if (placed && slots.some((p, i) => p !== i)) env.hint(`Mira ${skin.who} de nuevo: ¿qué tiene que pasar antes y qué después?`);
    else if (placed) env.hint(null);
  }

  // Mano demostrativa sobre la primera carta de la bandeja.
  demoHand(root, 60, 330, env);
  render();

  return {
    el: root,
    showExample() {
      ghost = true;
      env.sfx('UI_HINT');
      render();
    },
    resetPiece() {
      slots = [null, null, null];
      m1 = 0.33; m2 = 0.66; squash = false;
      selectedCard = null; selectedFrom = null; activeMarker = 1; ghost = false;
      env.hint(null);
      render();
    },
    quality: () => scoreMg08(slots, m1, m2, squash),
    isComplete: () => slots.every((p) => p !== null),
    async celebrate(signal) {
      playing = true; audience = true;
      render();
      env.sfx('PUZZLE_COMPLETE');
      for (let rep = 0; rep < 2 && !signal.skipped && !destroyed; rep++) await runPlayback(1500, signal);
      if (!destroyed) { playHead = -1; render(); }
      await sleep(600, signal);
      playing = false; audience = false;
      if (!destroyed) render();
    },
    destroy() { destroyed = true; cancelAnimationFrame(raf); root.remove(); },
  };
};
