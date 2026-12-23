// MG04 «El panel del portero» · Ingeniero (C04) · plantilla T02 «Construir y probar».
// Se colocan botón, cartel e icono en un panel junto a la puerta. «Probar»
// hace que un vecino use el panel en directo. La calidad es pura sobre el estado.
import type { GameFactory, GameEnv, MiniGame } from './types';
import { h, btn, board, singlePointer, animate, sleep, demoHand, clamp } from './common';
import { PAL, rect, disc, poly, shade } from '../art/pixel';
import { drawHero, drawVillager, drawGem } from '../art/sprites';

export type PartKind = 'boton' | 'cartel' | 'icono';
export const PARTS: PartKind[] = ['cartel', 'boton', 'icono'];
const PART_LABEL: Record<PartKind, string> = { boton: 'Botón', cartel: 'Cartel', icono: 'Icono' };
export type IconId = 'llave' | 'portal' | 'gema' | 'calavera' | 'estrella';
const ICON_LABEL: Record<IconId, string> = { llave: 'Llave', portal: 'Portal', gema: 'Gema', calavera: 'Calavera', estrella: 'Estrella' };

export interface Skin {
  button: [string, string];      // el primero es el texto claro
  sign: [string, string];
  icons: [IconId, IconId, IconId]; // el primero es el adecuado
  user: 'vecino' | 'viajero' | 'heroe';
  scale: number;                 // escala del sprite del usuario
}

export const SKINS: Record<'a' | 'b' | 'final', Skin> = {
  a: { button: ['Abrir puerta', 'Pulsar'], sign: ['Entrada a la aldea', 'Peligro'], icons: ['llave', 'calavera', 'estrella'], user: 'vecino', scale: 3 },
  b: { button: ['Cruzar el portal', 'Activar'], sign: ['Portal a la cima', 'No tocar'], icons: ['portal', 'calavera', 'estrella'], user: 'viajero', scale: 6 },
  final: { button: ['Restaurar el Prisma', 'Vale'], sign: ['Las cinco gemas', 'Cuidado'], icons: ['gema', 'calavera', 'estrella'], user: 'heroe', scale: 5 },
};

// Geometría (unidades lógicas del lienzo 472×240).
export const CW = 472, CH = 240, FLOOR = 232;
export const PANEL = { x: 12, y: 8, w: 200, h: 220 };
export const SIZE: Record<PartKind, { w: number; h: number }> = { boton: { w: 150, h: 44 }, cartel: { w: 180, h: 40 }, icono: { w: 48, h: 48 } };
const USER_X = 222;

/** Punto ideal del centro del botón: a la altura de la mano del usuario. */
export function idealPoint(s: Skin) { return { x: 130, y: FLOOR - 12 * s.scale }; }

export interface Part { kind: PartKind; choice: number; x: number; y: number } // x,y = centro
export type State = Partial<Record<PartKind, Part>>;

export function buttonDistance(s: Skin, st: State): number {
  const b = st.boton; if (!b) return Infinity;
  const p = idealPoint(s);
  return Math.hypot(b.x - p.x, b.y - p.y);
}

export function qualityOf(s: Skin, st: State): number {
  let q = 0;
  if (st.boton) {
    if (st.boton.choice === 0) q += 30;
    const d = buttonDistance(s, st);
    q += d <= 8 ? 30 : d >= 64 ? 0 : 30 * (1 - (d - 8) / 56);
  }
  if (st.icono && st.icono.choice === 0) q += 20;
  if (st.boton && st.cartel && st.cartel.y < st.boton.y) q += 20;
  return Math.round(q * 10) / 10;
}

export function clampInPanel(kind: PartKind, x: number, y: number) {
  const z = SIZE[kind];
  return { x: clamp(x, PANEL.x + z.w / 2 + 4, PANEL.x + PANEL.w - z.w / 2 - 4), y: clamp(y, PANEL.y + z.h / 2 + 4, PANEL.y + PANEL.h - z.h / 2 - 4) };
}

// ───────────────────────────── Dibujo ─────────────────────────────
type Ctx = CanvasRenderingContext2D;

function drawIcon(ctx: Ctx, id: IconId, cx: number, cy: number, r: number) {
  switch (id) {
    case 'llave':
      disc(ctx, cx - r * 0.45, cy, r * 0.4, PAL.gold); disc(ctx, cx - r * 0.45, cy, r * 0.16, PAL.paper);
      rect(ctx, cx - r * 0.1, cy - r * 0.1, r * 0.95, r * 0.22, PAL.gold);
      rect(ctx, cx + r * 0.5, cy, r * 0.15, r * 0.35, PAL.gold); rect(ctx, cx + r * 0.72, cy, r * 0.15, r * 0.28, PAL.gold);
      break;
    case 'portal':
      ctx.fillStyle = PAL.violet; ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.6, r * 0.85, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PAL.cyan; ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.38, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
      break;
    case 'gema': drawGem(ctx, 'sapphire', cx, cy, r * 0.8); break;
    case 'calavera':
      disc(ctx, cx, cy - r * 0.15, r * 0.6, '#E8E4F0'); rect(ctx, cx - r * 0.35, cy + r * 0.25, r * 0.7, r * 0.4, '#E8E4F0');
      disc(ctx, cx - r * 0.25, cy - r * 0.15, r * 0.16, PAL.ink); disc(ctx, cx + r * 0.25, cy - r * 0.15, r * 0.16, PAL.ink);
      break;
    case 'estrella': {
      const pts: [number, number][] = [];
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.38 : r * 0.85; pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); }
      poly(ctx, pts, PAL.gold); break;
    }
  }
}

function drawPart(ctx: Ctx, s: Skin, p: Part, sel: boolean, alpha = 1) {
  const z = SIZE[p.kind];
  const x0 = p.x - z.w / 2, y0 = p.y - z.h / 2;
  ctx.globalAlpha = alpha;
  if (p.kind === 'boton') {
    rect(ctx, x0, y0 + 4, z.w, z.h - 4, shade(PAL.coral, -0.4));
    rect(ctx, x0, y0, z.w, z.h - 6, PAL.coral);
    rect(ctx, x0 + 3, y0 + 3, z.w - 6, 3, shade(PAL.coral, 0.4));
    ctx.fillStyle = PAL.ink; ctx.font = '700 15px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(s.button[p.choice], p.x, p.y + 3, z.w - 10);
  } else if (p.kind === 'cartel') {
    rect(ctx, x0, y0, z.w, z.h, PAL.paper);
    rect(ctx, x0, y0, z.w, 3, PAL.paperShadow); rect(ctx, x0, y0 + z.h - 3, z.w, 3, PAL.paperShadow);
    ctx.fillStyle = PAL.ink; ctx.font = '700 15px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(s.sign[p.choice], p.x, p.y + 5, z.w - 10);
  } else {
    rect(ctx, x0, y0, z.w, z.h, '#3A3158');
    drawIcon(ctx, s.icons[p.choice], p.x, p.y, 20);
  }
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
  if (sel) { ctx.strokeStyle = PAL.cyan; ctx.lineWidth = 3; ctx.strokeRect(x0 - 3, y0 - 3, z.w + 6, z.h + 6); }
}

// ───────────────────────────── Estilos propios ─────────────────────────────
let styleDone = false;
function injectStyle() {
  if (styleDone) return;
  styleDone = true;
  const s = document.createElement('style');
  s.textContent = `
.mg04-root .mg-row { min-height: 64px; }
.mg04-opts .mg-btn { font-size: 15px; padding: 0 10px; }
.mg04-tag { font: 500 15px/18px var(--font); color: var(--text-secondary); }
`;
  document.head.appendChild(s);
}

// ───────────────────────────── Minirreto ─────────────────────────────
export const create: GameFactory = (env: GameEnv): MiniGame => {
  injectStyle();
  const sk = SKINS[env.skin];
  const ideal = idealPoint(sk);

  const root = h('div', 'mg-root mg04-root');
  const b = board(CW, CH);
  b.canvas.setAttribute('aria-label', 'Panel junto a la puerta');
  const tray = h('div', 'mg-row mg-center');
  const opts = h('div', 'mg-row mg-center mg04-opts');
  root.append(b.canvas, tray, opts);

  const st: State = {};
  // Elección pendiente de cada pieza antes de colocarla (null = sin elegir).
  const pending: Record<PartKind, number | null> = { boton: null, cartel: null, icono: null };
  let selected: PartKind | null = null;
  let ghost = false;
  let running = false;
  let destroyed = false;
  let userX = USER_X, userPose: 'idle' | 'cheer' | 'use' = 'idle', doorOpen = 0, puzzled = false, userAlpha = 1;
  let dragging: PartKind | null = null;

  const trayBtns = new Map<PartKind, HTMLButtonElement>();
  for (const k of PARTS) {
    const tb = h('button', 'mg-piece', undefined, { type: 'button' });
    tb.addEventListener('click', () => onTray(k));
    trayBtns.set(k, tb);
    tray.appendChild(tb);
  }
  const tryBtn = btn('Probar', () => void runPreview(), env, 'mg-btn primary');
  tray.appendChild(tryBtn);


  function choices(k: PartKind): string[] {
    return k === 'boton' ? sk.button : k === 'cartel' ? sk.sign : sk.icons.map((i) => ICON_LABEL[i]);
  }
  function currentChoice(k: PartKind): number | null { return st[k]?.choice ?? pending[k]; }

  function onTray(k: PartKind) {
    if (running || destroyed) return;
    env.activity();
    selected = selected === k ? null : k;
    env.sfx('UI_SELECT');
    if (selected && currentChoice(selected) === null) env.hint(k === 'icono' ? 'Elige qué icono lleva.' : 'Elige qué pone.');
    else if (selected && !st[selected]) env.hint('Ahora toca un punto del panel.');
    refresh();
  }

  function choose(k: PartKind, i: number) {
    if (running) return;
    if (st[k]) st[k]!.choice = i; else pending[k] = i;
    env.sfx('UI_SELECT');
    if (!st[k]) env.hint('Ahora toca un punto del panel.');
    refresh();
  }

  function hitPart(x: number, y: number): PartKind | null {
    for (const k of ['icono', 'boton', 'cartel'] as PartKind[]) {
      const p = st[k]; if (!p) continue;
      const z = SIZE[k];
      if (Math.abs(x - p.x) <= z.w / 2 && Math.abs(y - p.y) <= z.h / 2) return k;
    }
    return null;
  }

  const inPanel = (x: number, y: number) => x >= PANEL.x && x <= PANEL.x + PANEL.w && y >= PANEL.y && y <= PANEL.y + PANEL.h;

  singlePointer(b.canvas, {
    down: (e) => {
      if (running || destroyed) return;
      env.activity();
      const p = b.toLocal(e);
      const hit = hitPart(p.x, p.y);
      if (hit && (!selected || st[selected] || selected === hit)) {
        selected = hit; dragging = hit; env.sfx('UI_SELECT'); refresh(); return;
      }
      if (!selected) {
        if (inPanel(p.x, p.y)) { env.hint('Toca primero una pieza: cartel, botón o icono.'); env.sfx('UI_HINT'); }
        return;
      }
      if (!inPanel(p.x, p.y)) { env.hint('Las piezas van dentro del panel.'); env.sfx('UI_HINT'); return; }
      const ch = currentChoice(selected);
      if (ch === null) { env.hint(selected === 'icono' ? 'Elige primero qué icono lleva.' : 'Elige primero qué pone.'); env.sfx('UI_HINT'); refresh(); return; }
      const c = clampInPanel(selected, p.x, p.y);
      st[selected] = { kind: selected, choice: ch, x: c.x, y: c.y };
      pending[selected] = null;
      env.hint(null);
      env.sfx('PIECE_PLACE');
      resetUser();
      refresh();
    },
    move: (e) => {
      if (!dragging || running) return;
      const p = b.toLocal(e);
      const part = st[dragging]; if (!part) return;
      const c = clampInPanel(dragging, p.x, p.y);
      part.x = Math.round(c.x); part.y = Math.round(c.y);
      draw();
    },
    up: () => { if (dragging) { dragging = null; env.activity(); resetUser(); refresh(); } },
    cancel: () => { dragging = null; refresh(); },
  });

  function resetUser() { userX = USER_X; userPose = 'idle'; doorOpen = 0; puzzled = false; userAlpha = 1; }

  function refresh() {
    for (const [k, tb] of trayBtns) {
      const ch = currentChoice(k);
      tb.replaceChildren(h('span', '', PART_LABEL[k]), h('span', 'mg04-tag', ch === null ? '…' : choices(k)[ch]));
      tb.classList.toggle('selected', selected === k);
      tb.classList.toggle('used', !!st[k] && selected !== k);
      tb.setAttribute('aria-pressed', String(selected === k));
    }
    opts.replaceChildren();
    if (selected) {
      const ch = currentChoice(selected);
      choices(selected).forEach((label, i) => {
        const ob = btn(label, () => choose(selected!, i), env, 'mg-btn' + (ch === i ? ' on' : ''));
        ob.setAttribute('aria-pressed', String(ch === i));
        if (env.visualHelp) ob.prepend(h('span', '', `${i + 1}. `));
        opts.appendChild(ob);
      });
    } else {
      opts.appendChild(h('div', 'mg-note', 'Toca una pieza para elegir qué lleva.'));
    }
    tryBtn.disabled = running;
    draw();
  }

  function draw(t = 0) {
    const ctx = b.ctx;
    b.clear();
    // Fondo
    const wall = env.skin === 'a' ? '#6E5A8A' : env.skin === 'b' ? '#3A3158' : '#2A1B5C';
    rect(ctx, 0, 0, CW, CH, wall);
    for (let y = 0; y < FLOOR; y += 24) for (let x = (y / 24) % 2 ? 0 : 20; x < CW; x += 40) {
      ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, 40, 24);
    }
    rect(ctx, 0, FLOOR, CW, CH - FLOOR, env.skin === 'a' ? PAL.grassDark : PAL.stoneDark);
    // Puerta (o portal)
    const dx = 372, dy = 92, dw = 88, dh = FLOOR - 92;
    rect(ctx, dx - 6, dy - 6, dw + 12, dh + 6, PAL.stoneDark);
    if (env.skin === 'a') {
      rect(ctx, dx, dy, dw, dh, '#1E1838');
      const w = dw * (1 - doorOpen * 0.85);
      rect(ctx, dx, dy, w, dh, PAL.wood);
      for (let i = 1; i < 4; i++) rect(ctx, dx + (w * i) / 4, dy, 2, dh, PAL.woodDark);
      rect(ctx, dx + w - 14, dy + dh / 2, 6, 6, PAL.gold);
      if (doorOpen > 0) { ctx.globalAlpha = doorOpen * 0.5; rect(ctx, dx + w, dy, dw - w, dh, PAL.amber); ctx.globalAlpha = 1; }
    } else {
      rect(ctx, dx, dy, dw, dh, '#1E1838');
      ctx.fillStyle = doorOpen > 0 ? PAL.cyan : '#4A4170';
      ctx.beginPath(); ctx.ellipse(dx + dw / 2, dy + dh / 2, dw / 2 - 8, dh / 2 - 8, 0, 0, Math.PI * 2); ctx.fill();
      if (doorOpen > 0) { ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 5); disc(ctx, dx + dw / 2, dy + dh / 2, 18, PAL.white); ctx.globalAlpha = 1; }
    }
    // Panel
    rect(ctx, PANEL.x - 4, PANEL.y - 4, PANEL.w + 8, PANEL.h + 8, PAL.woodDark);
    rect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, '#C9B48E');
    for (let i = 1; i < 5; i++) rect(ctx, PANEL.x, PANEL.y + (PANEL.h * i) / 5, PANEL.w, 1, '#B39C74');
    rect(ctx, PANEL.x + PANEL.w / 2 - 3, PANEL.y + PANEL.h, 6, FLOOR - PANEL.y - PANEL.h, PAL.woodDark);
    // Alcance de la mano: marca sutil
    ctx.setLineDash([3, 5]); ctx.strokeStyle = 'rgba(33,21,51,.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(ideal.x, ideal.y, 32, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(userX, ideal.y); ctx.lineTo(ideal.x + 32, ideal.y); ctx.stroke();
    ctx.setLineDash([]);
    // Ejemplo fantasma
    if (ghost) {
      const signY = clampInPanel('cartel', ideal.x, ideal.y - 80).y;
      drawPart(ctx, sk, { kind: 'cartel', choice: 0, ...clampInPanel('cartel', PANEL.x + PANEL.w / 2, signY) }, false, 0.4);
      drawPart(ctx, sk, { kind: 'boton', choice: 0, ...clampInPanel('boton', ideal.x, ideal.y) }, false, 0.4);
      drawPart(ctx, sk, { kind: 'icono', choice: 0, ...clampInPanel('icono', PANEL.x + 40, ideal.y + 56) }, false, 0.4);
      ctx.setLineDash([5, 4]); ctx.strokeStyle = PAL.cyan; ctx.lineWidth = 2;
      const z = SIZE.boton; ctx.strokeRect(ideal.x - z.w / 2, ideal.y - z.h / 2, z.w, z.h); ctx.setLineDash([]);
    }
    // Piezas colocadas
    for (const k of ['cartel', 'boton', 'icono'] as PartKind[]) { const p = st[k]; if (p) drawPart(ctx, sk, p, selected === k); }
    // Usuario (mira al panel, a la izquierda)
    ctx.globalAlpha = userAlpha;
    const s = sk.scale, uy = FLOOR - 24 * s;
    if (sk.user === 'vecino') drawVillager(ctx, 0, userX, uy, s, userPose === 'cheer', false);
    else if (sk.user === 'viajero') drawVillager(ctx, 2, userX, uy, s, userPose === 'cheer', false);
    else drawHero(ctx, env.hero, userX, uy, s, userPose, true);
    ctx.globalAlpha = 1;
    if (puzzled) {
      ctx.fillStyle = PAL.white; ctx.font = '800 26px sans-serif';
      ctx.fillText('?', userX + 8 * s - 6, uy - 6);
    }
  }

  type TryResult = { ok: boolean; reason: string | null };
  function evaluateTry(): TryResult {
    const bt = st.boton;
    if (!bt) return { ok: false, reason: 'Aún falta el botón en el panel.' };
    if (bt.choice !== 0) return { ok: false, reason: `No entiende qué hace «${sk.button[bt.choice]}».` };
    const d = buttonDistance(sk, st);
    if (d > 32) {
      if (bt.y < ideal.y - 24) return { ok: false, reason: 'El botón le queda muy alto.' };
      if (bt.y > ideal.y + 24) return { ok: false, reason: 'El botón le queda muy bajo.' };
      return { ok: false, reason: 'El botón le queda lejos de la mano.' };
    }
    return { ok: true, reason: null };
  }

  async function play(signal?: { skipped: boolean }): Promise<TryResult> {
    const r = evaluateTry();
    resetUser();
    userX = CW + 10;
    await animate(700, (t) => { userX = CW + 10 + (USER_X - CW - 10) * t; draw(); }, env, signal);
    userPose = 'use'; draw();
    await sleep(env.reducedMotion ? 0 : 350, signal);
    if (destroyed) return r;
    if (!r.ok) { userPose = 'idle'; puzzled = true; draw(); return r; }
    await animate(500, (t) => { doorOpen = t; draw(performance.now() / 1000); }, env, signal);
    userPose = 'cheer'; draw();
    await sleep(env.reducedMotion ? 0 : 300, signal);
    await animate(900, (t) => { userX = USER_X + (390 - USER_X) * t; userAlpha = 1 - t * 0.9; userPose = 'idle'; draw(performance.now() / 1000); }, env, signal);
    return r;
  }

  async function runPreview() {
    if (running || destroyed) return;
    running = true; dragging = null; refresh();
    env.sfx('PREVIEW_START');
    const r = await play();
    running = false;
    if (destroyed) return;
    if (r.ok) { env.sfx('PUZZLE_COMPLETE'); env.hint(isComplete() ? '¡Funciona! El panel le sirve.' : '¡Funciona! Aún puedes añadir lo que falta.'); }
    else env.hint(r.reason);
    // Tras la prueba el usuario vuelve a su sitio para seguir ajustando.
    if (r.ok) { await sleep(env.reducedMotion ? 0 : 600); if (!destroyed) resetUser(); }
    refresh();
  }

  const isComplete = () => !!(st.boton && st.cartel && st.icono);

  let demoDone = false;
  function maybeDemo() {
    if (demoDone || !root.isConnected) return;
    demoDone = true;
    const first = trayBtns.get(PARTS[0])!;
    let x = 0, y = 0, e: HTMLElement | null = first;
    while (e && e !== root) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent as HTMLElement | null; }
    demoHand(root, x + first.offsetWidth / 2 - 10, y + first.offsetHeight / 2, env);
  }
  requestAnimationFrame(() => maybeDemo());

  refresh();

  return {
    el: root,
    showExample() { ghost = true; env.sfx('UI_HINT'); draw(); },
    resetPiece() {
      if (running) return;
      delete st.boton; delete st.cartel; delete st.icono;
      pending.boton = pending.cartel = pending.icono = null;
      selected = null; ghost = false; resetUser(); env.hint(null); refresh();
    },
    quality: () => qualityOf(sk, st),
    isComplete,
    async celebrate(signal) {
      running = true; refresh();
      await play(signal);
      if (!signal.skipped && !destroyed) await sleep(400, signal);
      running = false;
      if (!destroyed) { resetUser(); refresh(); }
    },
    onShow() { maybeDemo(); draw(); },
    destroy() { destroyed = true; root.remove(); },
  };
};
