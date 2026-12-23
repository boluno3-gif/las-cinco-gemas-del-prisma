// MG09 «El caldero del portal» · Alquimista (C09) · plantilla T05 «Línea de tiempo».
// Tres ingredientes (forma, color, velocidad) cambian en directo las partículas
// sobre el objetivo; un marcador de estallido se alinea con el anillo de runas.
// Calidad = 20 por ingrediente que encaja (máx 60) + 40·max(0, 1 − |t − T| / 0,5).
import type { GameEnv, GameFactory, MiniGame } from './types';
import type { SkinId } from '../content/story';
import { h, btn, board, singlePointer, sleep, demoHand, clamp, round1 } from './common';
import { PAL, rect, disc, poly } from '../art/pixel';

type Ctx = CanvasRenderingContext2D;
type Slot = 'forma' | 'color' | 'velocidad';
const SLOTS: Slot[] = ['forma', 'color', 'velocidad'];
const SLOT_LABEL: Record<Slot, string> = { forma: 'Forma', color: 'Color', velocidad: 'Velocidad' };

const CSS = `
.mg09-root { gap: 6px; }
.mg09-order { padding: 4px 10px; display: flex; flex-direction: column; gap: 2px; }
.mg09-order b { font: 800 15px/18px var(--font); }
.mg09-clues { display: flex; gap: 6px; }
.mg09-clue { flex: 1; font: 600 14px/17px var(--font); text-align: center; background: rgba(200,149,87,.25); border-radius: 6px; padding: 2px 4px; }
.mg09-slots { display: flex; gap: 8px; }
.mg09-slot { flex: 1; height: 64px; cursor: pointer; flex-direction: column; gap: 0; padding: 2px 4px; text-align: center; line-height: 18px; }
.mg09-slot small { font: 600 12px/14px var(--font); color: var(--text-secondary); }
.mg09-slot.mg09-filled { border-style: solid; border-color: var(--paper-shadow); background: var(--paper); color: var(--text-ink); }
.mg09-slot.mg09-filled small { color: #6A4A2A; }
.mg09-slot.mg09-active { border-color: var(--cyan); box-shadow: 0 0 0 3px var(--cyan); }
.mg09-slot .mg09-ghost { color: var(--cyan); }
.mg09-slot.mg09-filled .mg09-ghost { color: #2A6A70; }
.mg09-opts { display: flex; gap: 8px; }
.mg09-opt { flex: 1; height: 64px; flex-direction: row; gap: 8px; font-size: 16px; }
.mg09-sw { width: 18px; height: 18px; border-radius: 50%; border: 2px solid var(--text-ink); flex: none; }
.mg09-ctl { display: flex; gap: 8px; }
.mg09-ctl .mg-btn { padding: 0 8px; }
.mg09-arrow { width: 80px; font-size: 16px; }
.mg09-cast { flex: 1; }
`;

function injectCss(id: string, css: string) {
  if (document.getElementById(id)) return;
  const s = document.createElement('style');
  s.id = id;
  s.textContent = css;
  document.head.appendChild(s);
}

interface Opt { id: string; label: string; color?: string }
interface SkinDef {
  title: string;
  clues: [string, string, string];             // una pista por ingrediente (color, velocidad, forma)
  options: Record<Slot, Opt[]>;
  target: Record<Slot, string>;
  T: number;                                    // instante en que se alinea el anillo (s)
}

const FORMS: Opt[] = [{ id: 'chispas', label: 'Chispas' }, { id: 'humo', label: 'Humo' }, { id: 'espiral', label: 'Espiral' }];
const SPEEDS: Opt[] = [{ id: 'lenta', label: 'Lenta' }, { id: 'media', label: 'Media' }, { id: 'rapida', label: 'Rápida' }];

const SKINS: Record<SkinId, SkinDef> = {
  a: {
    title: 'Encargo: encender las lámparas',
    clues: ['Cálido como una vela', 'Suave y lento', 'En chispas pequeñas'],
    options: {
      forma: [FORMS[1], FORMS[0], FORMS[2]],
      color: [{ id: 'azul', label: 'Azul hielo', color: '#9FE3FF' }, { id: 'verde', label: 'Verde musgo', color: '#6E9E4A' }, { id: 'ambar', label: 'Ámbar', color: '#FFB347' }],
      velocidad: [SPEEDS[2], SPEEDS[0], SPEEDS[1]],
    },
    target: { forma: 'chispas', color: 'ambar', velocidad: 'lenta' },
    T: 1.8,
  },
  b: {
    title: 'Encargo: abrir el cristal del portal',
    clues: ['Frío como el hielo', 'Tranquilo y lento', 'Girando como un remolino'],
    options: {
      forma: [FORMS[0], FORMS[2], FORMS[1]],
      color: [{ id: 'rosa', label: 'Rosa', color: '#F7A8D0' }, { id: 'ambar', label: 'Ámbar', color: '#FFB347' }, { id: 'azul', label: 'Azul hielo', color: '#9FE3FF' }],
      velocidad: [SPEEDS[1], SPEEDS[2], SPEEDS[0]],
    },
    target: { forma: 'espiral', color: 'azul', velocidad: 'lenta' },
    T: 1.4,
  },
  final: {
    title: 'Encargo: barrer la sombra del cristal',
    clues: ['Brillante como el sol', 'Rápido', 'En chispas'],
    options: {
      forma: [FORMS[2], FORMS[1], FORMS[0]],
      color: [{ id: 'gris', label: 'Gris', color: '#9A96A8' }, { id: 'violeta', label: 'Violeta oscuro', color: '#5A2E8A' }, { id: 'dorado', label: 'Blanco dorado', color: '#FFF1B8' }],
      velocidad: [SPEEDS[0], SPEEDS[1], SPEEDS[2]],
    },
    target: { forma: 'chispas', color: 'dorado', velocidad: 'rapida' },
    T: 2.2,
  },
};

export const MAX_T = 3;
export function timingScore(t: number, T: number): number { return Math.max(0, 1 - Math.abs(t - T) / 0.5); }
export function scoreMg09(choice: Record<Slot, string | null>, target: Record<Slot, string>, t: number, T: number): number {
  const matches = SLOTS.filter((s) => choice[s] === target[s]).length;
  return clamp(round1(20 * matches + 40 * timingScore(t, T)), 0, 100);
}
export const MG09_SKINS = SKINS;

const SPEED_MUL: Record<string, number> = { lenta: 0.45, media: 1, rapida: 2 };
const N_PARTICLES = 24;

/** Partículas deterministas en función del tiempo (sin estado): como mucho 24. */
function drawParticles(ctx: Ctx, form: string | null, color: string, speed: string | null, time: number, cx: number, cy: number, spread: number, strength = 1) {
  if (!form) return;
  const v = SPEED_MUL[speed ?? 'media'];
  const n = Math.round(N_PARTICLES * clamp(strength, 0.25, 1));
  for (let i = 0; i < n; i++) {
    const seed = (i * 0.618034) % 1;
    const ph = (time * v * 0.6 + seed) % 1;
    let x: number, y: number, r: number, a: number;
    if (form === 'chispas') {
      x = cx + (seed - 0.5) * spread * 1.6 + Math.sin((time * v + i) * 3) * 4;
      y = cy + spread * 0.5 - ph * spread * 1.2;
      r = 1 + (i % 3 === 0 ? 1 : 0);
      a = (1 - ph) * (0.6 + 0.4 * Math.abs(Math.sin((time * v * 4 + i) * 2)));
    } else if (form === 'humo') {
      x = cx + (seed - 0.5) * spread + Math.sin(ph * 4 + i) * 10;
      y = cy + spread * 0.5 - ph * spread;
      r = 3 + ph * 7;
      a = 0.45 * (1 - ph);
    } else {
      const ang = ph * Math.PI * 4 + seed * Math.PI * 2;
      const rad = spread * 0.15 + ph * spread * 0.6;
      x = cx + Math.cos(ang) * rad;
      y = cy + Math.sin(ang) * rad * 0.7;
      r = 2;
      a = 1 - ph * 0.8;
    }
    ctx.globalAlpha = clamp(a * strength, 0, 1);
    disc(ctx, x, y, r, color);
  }
  ctx.globalAlpha = 1;
}

export const create: GameFactory = (env: GameEnv): MiniGame => {
  injectCss('mg09-css', CSS);
  const skin = SKINS[env.skin];
  const root = h('div', 'mg-root mg09-root');

  // ─── Estado ───
  let choice: Record<Slot, string | null> = { forma: null, color: null, velocidad: null };
  let activeSlot: Slot = 'forma';
  let marker = 0.5;
  let ghost = false;
  let casting = false;
  let castTime = -1;          // tiempo simulado del hechizo (0..3 s) mientras se ve
  let burstAge = -1;          // segundos desde el estallido
  let transformed = 0;        // 0..1 transformación del objetivo
  let destroyed = false;
  let visible = true;
  let raf = 0;
  const t0 = performance.now();

  // ─── Encargo ───
  const order = h('div', 'mg-paper mg09-order');
  order.appendChild(h('b', '', skin.title));
  const clues = h('div', 'mg09-clues');
  for (const c of skin.clues) clues.appendChild(h('span', 'mg09-clue', c));
  order.appendChild(clues);
  root.appendChild(order);

  // ─── Lienzo del objetivo ───
  const view = board(472, 146);
  root.appendChild(view.canvas);

  // ─── Huecos del caldero ───
  const slotRow = h('div', 'mg09-slots');
  const slotEls = {} as Record<Slot, HTMLButtonElement>;
  for (const s of SLOTS) {
    const b = h('button', 'mg-slot mg09-slot', undefined, { type: 'button' });
    b.addEventListener('click', () => { if (casting) return; env.activity(); activeSlot = s; env.sfx('UI_SELECT'); render(); });
    slotEls[s] = b;
    slotRow.appendChild(b);
  }
  root.appendChild(slotRow);

  // ─── Opciones del hueco activo ───
  const opts = h('div', 'mg09-opts');
  root.appendChild(opts);

  // ─── Barra de tiempo ───
  const tl = board(472, 52);
  root.appendChild(tl.canvas);
  const X0 = 22, X1 = 450;
  const toX = (t: number) => X0 + ((X1 - X0) * t) / MAX_T;
  const toT = (x: number) => ((x - X0) / (X1 - X0)) * MAX_T;
  const setMarker = (t: number) => { marker = Math.round(clamp(t, 0, MAX_T) * 20) / 20; };

  singlePointer(tl.canvas, {
    down: (e) => { if (casting) return; env.activity(); setMarker(toT(tl.toLocal(e).x)); render(); },
    move: (e) => { if (casting) return; setMarker(toT(tl.toLocal(e).x)); render(); },
    up: () => { if (!casting) { env.activity(); env.sfx('UI_SELECT'); } },
  });

  // ─── Controles ───
  const ctl = h('div', 'mg09-ctl');
  const left = btn('◀ antes', () => nudge(-0.1), env, 'mg-btn mg09-arrow', 'Mover el estallido antes');
  const right = btn('después ▶', () => nudge(0.1), env, 'mg-btn mg09-arrow', 'Mover el estallido después');
  const cast = btn('✦ Ver el hechizo', () => { void preview(); }, env, 'mg-btn primary mg09-cast');
  ctl.append(left, right, cast);
  root.appendChild(ctl);

  function nudge(d: number) {
    if (casting) return;
    setMarker(Math.round((marker + d) * 10) / 10);
    env.sfx('UI_SELECT');
    render();
  }

  const optFor = (s: Slot, id: string | null) => skin.options[s].find((o) => o.id === id) ?? null;
  const colorNow = () => optFor('color', choice.color)?.color ?? PAL.lilac;

  function pick(s: Slot, id: string) {
    if (casting) return;
    choice[s] = id;
    env.sfx('PIECE_PLACE');
    const next = SLOTS.find((x) => choice[x] === null);
    if (next) activeSlot = next;
    render();
  }

  // ─── Dibujo ───
  const TX = 300, TY = 74;     // centro del objetivo
  const RING_R = 52;

  function ringAngle(time: number) { return (time - skin.T) * 2.2; }

  function drawTarget(c: Ctx, tr: number, time: number) {
    if (env.skin === 'a') {
      // Sala del castillo con tres lámparas
      rect(c, 0, 0, 472, 146, '#1E1838');
      for (let i = 0; i < 6; i++) rect(c, i * 80, 120, 78, 26, i % 2 ? '#2B2248' : '#332A55');
      for (let i = 0; i < 3; i++) {
        const lx = TX - 70 + i * 70, ly = 70;
        rect(c, lx - 1, 0, 2, ly - 14, PAL.stoneDark);
        if (tr > 0) { c.globalAlpha = 0.35 * tr; disc(c, lx, ly, 22, PAL.amber); c.globalAlpha = 1; }
        poly(c, [[lx - 10, ly - 14], [lx + 10, ly - 14], [lx + 7, ly + 8], [lx - 7, ly + 8]], PAL.stoneDark);
        rect(c, lx - 5, ly - 10, 10, 14, tr > 0.5 ? '#FFE3A3' : '#4A4560');
        if (tr > 0.5) disc(c, lx, ly - 4, 3, PAL.white);
      }
    } else if (env.skin === 'b') {
      rect(c, 0, 0, 472, 146, '#24305C');
      rect(c, 0, 118, 472, 28, '#3A4570');
      // Arco del portal
      c.fillStyle = PAL.stoneDark;
      c.beginPath(); c.arc(TX, TY + 8, 44, Math.PI, 0); c.lineTo(TX + 44, 120); c.lineTo(TX + 30, 120); c.lineTo(TX + 30, TY + 8); c.arc(TX, TY + 8, 30, 0, Math.PI, true); c.lineTo(TX - 30, 120); c.lineTo(TX - 44, 120); c.closePath(); c.fill();
      c.fillStyle = tr > 0 ? `rgba(127,220,255,${0.25 + 0.6 * tr})` : '#141A38';
      c.beginPath(); c.arc(TX, TY + 8, 29, Math.PI, 0); c.lineTo(TX + 29, 120); c.lineTo(TX - 29, 120); c.closePath(); c.fill();
      if (tr > 0.3) { c.globalAlpha = tr; for (let k = 0; k < 3; k++) { c.strokeStyle = PAL.white; c.lineWidth = 1; c.beginPath(); c.ellipse(TX, TY + 30, 8 + k * 7 + Math.sin(time * 2) * 2, 12 + k * 9, 0, 0, Math.PI * 2); c.stroke(); } c.globalAlpha = 1; }
      // Cristal en la clave
      poly(c, [[TX, TY - 46], [TX + 8, TY - 36], [TX, TY - 26], [TX - 8, TY - 36]], tr > 0.5 ? '#BFF7F8' : '#6A7FA0');
    } else {
      rect(c, 0, 0, 472, 146, '#1A1236');
      const cl = tr > 0.5 ? PAL.cyan : '#4A3A6A';
      if (tr > 0.5) { c.globalAlpha = 0.25; disc(c, TX, TY, 40, PAL.cyan); c.globalAlpha = 1; }
      poly(c, [[TX, TY - 34], [TX + 20, TY - 6], [TX + 12, TY + 30], [TX - 12, TY + 30], [TX - 20, TY - 6]], cl);
      poly(c, [[TX, TY - 34], [TX + 20, TY - 6], [TX, TY]], tr > 0.5 ? '#BFF7F8' : '#6A5A8A');
      // Sombra que lo envuelve
      const shadow = 1 - tr;
      if (shadow > 0) {
        c.globalAlpha = 0.75 * shadow;
        for (let i = 0; i < 9; i++) {
          const a = i * 0.7 + time * 0.6;
          disc(c, TX + Math.cos(a) * (22 + (i % 3) * 6) + tr * 120, TY + Math.sin(a) * 26, 10 + (i % 3) * 3, '#0B0618');
        }
        c.globalAlpha = 1;
      }
    }
    // Caldero (abajo a la izquierda)
    const kx = 80, ky = 112;
    disc(c, kx, ky, 26, PAL.outline);
    rect(c, kx - 30, ky - 26, 60, 6, PAL.stoneDark);
    rect(c, kx - 24, ky - 20, 48, 4, colorNow());
    for (let i = 0; i < 3; i++) {
      const by = ky - 24 - ((time * 18 + i * 9) % 26);
      c.globalAlpha = 0.7;
      disc(c, kx - 12 + i * 12, by, 2, colorNow());
    }
    c.globalAlpha = 1;
    c.fillStyle = PAL.mist;
    c.font = '600 12px sans-serif';
    c.fillText('Caldero', kx - 22, 142);
  }

  function drawRing(c: Ctx, angle: number, glow: boolean) {
    c.save();
    c.translate(TX, TY);
    c.strokeStyle = glow ? PAL.gold : PAL.lilac;
    c.lineWidth = glow ? 3 : 2;
    c.globalAlpha = 0.9;
    c.beginPath(); c.arc(0, 0, RING_R, 0, Math.PI * 2); c.stroke();
    // marca fija arriba
    c.fillStyle = PAL.gold;
    c.beginPath(); c.moveTo(-6, -RING_R - 12); c.lineTo(6, -RING_R - 12); c.lineTo(0, -RING_R - 3); c.closePath(); c.fill();
    c.rotate(angle);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6 - Math.PI / 2;
      const x = Math.cos(a) * RING_R, y = Math.sin(a) * RING_R;
      c.fillStyle = i === 0 ? (glow ? PAL.white : PAL.gold) : PAL.lilac;
      c.fillRect(x - 3, y - 3, 6, 6);
    }
    c.restore();
    c.globalAlpha = 1;
  }

  function drawView(time: number) {
    const c = view.ctx;
    view.clear();
    drawTarget(c, transformed, time);
    if (casting && env.reducedMotion) return; // los paneles numerados se dibujan aparte
    const aligned = casting && castTime >= 0 && Math.abs(castTime - skin.T) < 0.1;
    drawRing(c, casting && castTime >= 0 ? ringAngle(castTime) : transformed > 0 ? 0 : 0.6, aligned || transformed > 0);
    if (burstAge >= 0) {
      const q = timingScore(marker, skin.T);
      const k = clamp(1 - burstAge / 0.9, 0, 1);
      c.globalAlpha = k * (0.3 + 0.7 * q);
      disc(c, TX, TY, 10 + (1 - k) * 50 * (0.4 + 0.6 * q), colorNow());
      c.globalAlpha = 1;
      drawParticles(c, choice.forma, colorNow(), 'rapida', burstAge * 2, TX, TY, 90, 1);
    } else {
      const shown = env.reducedMotion ? 0.8 : time;
      drawParticles(c, choice.forma, colorNow(), choice.velocidad, shown, TX, TY, 70, casting ? 0.5 : 1);
    }
  }

  /** Movimiento reducido: dos imágenes numeradas del hechizo. */
  function drawReducedPanels() {
    const c = view.ctx;
    view.clear();
    const q = timingScore(marker, skin.T);
    for (let k = 0; k < 2; k++) {
      c.save();
      c.beginPath(); c.rect(k * 236, 0, 236, 146); c.clip();
      c.translate(k * 236 - 182, 0);
      drawTarget(c, k === 1 ? q : 0, 0.5);
      if (k === 0) drawRing(c, ringAngle(marker), Math.abs(marker - skin.T) < 0.1);
      else { c.globalAlpha = 0.3 + 0.6 * q; disc(c, TX, TY, 20 + 30 * q, colorNow()); c.globalAlpha = 1; drawParticles(c, choice.forma, colorNow(), choice.velocidad, 0.8, TX, TY, 80, 1); }
      c.restore();
      c.strokeStyle = PAL.lilac; c.lineWidth = 2; c.strokeRect(k * 236 + 2, 2, 232, 142);
      c.fillStyle = PAL.gold; c.font = '800 16px sans-serif';
      c.fillText(k === 0 ? '1 · El anillo al estallar' : '2 · El hechizo', k * 236 + 10, 22);
    }
  }

  function drawTimeline() {
    const c = tl.ctx;
    tl.clear();
    c.fillStyle = '#3A2E5E';
    c.fillRect(X0, 26, X1 - X0, 10);
    c.fillStyle = PAL.secondary;
    c.font = '600 11px sans-serif';
    for (let s = 0; s <= MAX_T; s++) {
      c.fillRect(toX(s) - 1, 22, 2, 18);
      c.fillText(`${s} s`, toX(s) - 7, 50);
    }
    // Anillo de runas en el instante de alineación
    const rx = toX(skin.T);
    c.strokeStyle = PAL.gold; c.lineWidth = 2;
    c.beginPath(); c.arc(rx, 12, 9, 0, Math.PI * 2); c.stroke();
    c.fillStyle = PAL.gold;
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; c.fillRect(rx + Math.cos(a) * 9 - 2, 12 + Math.sin(a) * 9 - 2, 4, 4); }
    c.fillRect(rx - 1, 21, 2, 18);
    if (ghost) {
      c.setLineDash([4, 3]); c.strokeStyle = PAL.cyan;
      c.beginPath(); c.moveTo(rx, 2); c.lineTo(rx, 44); c.stroke();
      c.setLineDash([]);
    }
    // Marcador del estallido (estrella)
    const mx = toX(marker);
    c.fillStyle = PAL.light;
    c.fillRect(mx - 2, 20, 4, 22);
    const star: [number, number][] = [];
    for (let i = 0; i < 8; i++) { const r = i % 2 ? 4 : 10; const a = (i * Math.PI) / 4 - Math.PI / 2; star.push([mx + Math.cos(a) * r, 31 + Math.sin(a) * r]); }
    poly(c, star, PAL.amber);
    if (casting && !env.reducedMotion && castTime >= 0) { c.fillStyle = PAL.cyan; c.fillRect(toX(castTime) - 1, 18, 2, 26); }
  }

  function render() {
    for (const s of SLOTS) {
      const el = slotEls[s];
      el.textContent = '';
      el.appendChild(h('small', '', SLOT_LABEL[s]));
      const o = optFor(s, choice[s]);
      el.appendChild(h('span', '', o ? o.label : ' ')); // hueco en blanco: mantiene la altura sin poner «Vacío»
      if (ghost) el.appendChild(h('small', 'mg09-ghost', `Ejemplo: ${optFor(s, skin.target[s])!.label}`));
      el.classList.toggle('mg09-filled', !!o);
      el.classList.toggle('mg09-active', activeSlot === s);
      el.setAttribute('aria-label', `${SLOT_LABEL[s]}: ${o ? o.label : 'vacío'}`);
    }
    opts.textContent = '';
    for (const o of skin.options[activeSlot]) {
      const b = h('button', 'mg-piece mg09-opt', undefined, { type: 'button', 'aria-label': `${SLOT_LABEL[activeSlot]}: ${o.label}` });
      if (o.color) { const sw = h('span', 'mg09-sw'); sw.style.background = o.color; b.appendChild(sw); }
      b.appendChild(h('span', '', o.label));
      b.classList.toggle('selected', choice[activeSlot] === o.id);
      if (ghost && skin.target[activeSlot] === o.id) b.classList.add('mg-ghost');
      b.addEventListener('click', () => { env.activity(); pick(activeSlot, o.id); });
      opts.appendChild(b);
    }
    cast.disabled = casting;
    drawTimeline();
    if (casting && env.reducedMotion) drawReducedPanels();
    else if (env.reducedMotion || !visible) drawView(0.8);
  }

  // Bucle continuo de partículas (solo con movimiento normal).
  function loop() {
    if (destroyed || !visible) return;
    if (!env.reducedMotion) drawView((performance.now() - t0) / 1000);
    raf = requestAnimationFrame(loop);
  }

  async function playCast(signal?: { skipped: boolean }) {
    casting = true;
    render();
    if (env.reducedMotion) {
      await sleep(1600, signal);
      casting = false;
      return;
    }
    const realMs = 3000;
    let burstSfx = false;
    await new Promise<void>((res) => {
      const start = performance.now();
      const tick = () => {
        if (destroyed) return res();
        const f = signal?.skipped ? 1 : Math.min(1, (performance.now() - start) / realMs);
        castTime = f * MAX_T;
        burstAge = castTime >= marker ? castTime - marker : -1;
        if (burstAge >= 0 && !burstSfx) { burstSfx = true; env.sfx('MAGIC_RESOLVE'); }
        drawTimeline();
        if (!visible) drawView(castTime);
        if (f >= 1) res(); else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await sleep(500, signal);
    casting = false; castTime = -1; burstAge = -1;
  }

  async function preview() {
    if (casting) return;
    env.sfx('PREVIEW_START');
    await playCast();
    if (destroyed) return;
    render();
    const d = marker - skin.T;
    if (Math.abs(d) <= 0.1) env.hint('¡Justo cuando el anillo se alinea!');
    else if (d < 0) env.hint('El hechizo estalla antes de que el anillo se alinee: mueve la estrella hacia el anillo.');
    else env.hint('El hechizo estalla tarde: el anillo ya se había alineado. Mueve la estrella hacia el anillo.');
    if (SLOTS.every((s) => choice[s] !== null) && SLOTS.some((s) => choice[s] !== skin.target[s])) {
      await sleep(2200);
      if (!destroyed && !casting) env.hint('Vuelve a leer el encargo: ¿cada ingrediente encaja con una pista?');
    }
  }

  demoHand(root, 60, 300, env);
  render();
  raf = requestAnimationFrame(loop);

  return {
    el: root,
    showExample() { ghost = true; env.sfx('UI_HINT'); render(); },
    resetPiece() {
      choice = { forma: null, color: null, velocidad: null };
      activeSlot = 'forma'; marker = 0.5; ghost = false; transformed = 0;
      env.hint(null);
      render();
    },
    quality: () => scoreMg09(choice, skin.target, marker, skin.T),
    isComplete: () => SLOTS.every((s) => choice[s] !== null),
    async celebrate(signal) {
      casting = true;
      cast.disabled = true;
      env.sfx('PUZZLE_COMPLETE');
      if (env.reducedMotion || signal.skipped) {
        transformed = 1; casting = false; burstAge = -1;
        drawView(0.8); drawTimeline();
        await sleep(1200, signal);
        return;
      }
      await new Promise<void>((res) => {
        const start = performance.now();
        const tick = () => {
          if (destroyed) return res();
          const f = signal.skipped ? 1 : Math.min(1, (performance.now() - start) / 1400);
          burstAge = f * 0.9;
          transformed = clamp((f - 0.3) / 0.6, 0, 1);
          if (!visible) drawView(f * 2);
          if (f >= 1) res(); else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      burstAge = -1; transformed = 1; casting = false;
      await sleep(1000, signal);
    },
    onShow() { if (!visible) { visible = true; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); } },
    onHide() { visible = false; cancelAnimationFrame(raf); },
    destroy() { destroyed = true; visible = false; cancelAnimationFrame(raf); root.remove(); },
  };
};
