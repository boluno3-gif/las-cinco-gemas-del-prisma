// MG03 «Runas del autómata» · Hechicero (C03) · plantilla T02 «Construir y probar».
// Una tira de hasta 6 runas guía a un autómata por una cuadrícula 5×4.
// La calidad se calcula ejecutando la tira actual (pura y determinista).
import type { GameFactory, GameEnv, MiniGame } from './types';
import { h, btn, board, singlePointer, animate, sleep, demoHand } from './common';
import { PAL, rect, disc, poly, shade } from '../art/pixel';
import { drawGuardian, drawGem } from '../art/sprites';

export type Rune = 'F' | 'R' | 'L' | 'J' | 'P' | 'C';
export const RUNES: Rune[] = ['F', 'R', 'L', 'J', 'P', 'C'];
const RUNE_NAME: Record<Rune, string> = {
  F: 'Avanza', R: 'Gira a la derecha', L: 'Gira a la izquierda', J: 'Salta', P: 'Repite ×2', C: 'Si hay roca, salta',
};
const RUNE_SHORT: Record<Rune, string> = { F: 'Avanza', R: 'Gira der.', L: 'Gira izq.', J: 'Salta', P: 'Repite ×2', C: 'Si roca, salta' };
const RUNE_GLYPH: Record<Rune, string> = { F: '⇧', R: '↻', L: '↺', J: '⤴', P: '×2', C: '◆?' };

export const COLS = 5, ROWS = 4, MAX = 6;
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1]; // 0 E, 1 S, 2 O, 3 N
type Cell = [number, number];

export interface Level { start: Cell; dir: number; goal: Cell; rocks: Cell[] }

export const LEVELS: Record<'a' | 'b' | 'final', Level> = {
  // Barca de runas: una roca en mitad del río.
  a: { start: [0, 2], dir: 0, goal: [4, 2], rocks: [[2, 2]] },
  // Runas del pecho: subida en escalera hasta el pedestal; «Repite ×2» la acorta.
  b: { start: [0, 3], dir: 0, goal: [3, 0], rocks: [[1, 2], [3, 3]] },
  // Runas del pedestal: circuito con dos rocas; la chispa salta y repite.
  final: { start: [0, 3], dir: 0, goal: [4, 0], rocks: [[2, 3], [0, 1]] },
};

/** Desarrolla la tira: «Repite ×2» ejecuta dos veces todo lo que va detrás. */
export function expand(prog: Rune[], off = 0): { r: Rune; i: number }[] {
  const out: { r: Rune; i: number }[] = [];
  for (let i = 0; i < prog.length; i++) {
    if (prog[i] === 'P') { const rest = expand(prog.slice(i + 1), off + i + 1); return out.concat(rest, rest); }
    out.push({ r: prog[i], i: i + off });
  }
  return out;
}

export interface Step { x: number; y: number; dir: number; i: number; kind: 'move' | 'jump' | 'turn' }
export interface RunResult { steps: Step[]; reached: boolean; crashAt: number | null; x: number; y: number }

const isRock = (lv: Level, x: number, y: number) => lv.rocks.some((r) => r[0] === x && r[1] === y);
const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

export function run(lv: Level, prog: Rune[]): RunResult {
  let [x, y] = lv.start; let d = lv.dir;
  const steps: Step[] = [];
  const atGoal = () => x === lv.goal[0] && y === lv.goal[1];
  if (atGoal()) return { steps, reached: true, crashAt: null, x, y };
  for (const a of expand(prog)) {
    let r = a.r;
    if (r === 'C') r = isRock(lv, x + DX[d], y + DY[d]) ? 'J' : 'F';
    if (r === 'R') { d = (d + 1) % 4; steps.push({ x, y, dir: d, i: a.i, kind: 'turn' }); }
    else if (r === 'L') { d = (d + 3) % 4; steps.push({ x, y, dir: d, i: a.i, kind: 'turn' }); }
    else {
      const n = r === 'J' ? 2 : 1;
      const nx = x + DX[d] * n, ny = y + DY[d] * n;
      if (!inside(nx, ny) || isRock(lv, nx, ny)) return { steps, reached: false, crashAt: a.i, x, y };
      x = nx; y = ny;
      steps.push({ x, y, dir: d, i: a.i, kind: n === 2 ? 'jump' : 'move' });
    }
    if (atGoal()) return { steps, reached: true, crashAt: null, x, y };
  }
  return { steps, reached: false, crashAt: null, x, y };
}

/** Longitud mínima de una tira que llega, por fuerza bruta (1..6 runas). */
export function optimal(lv: Level): { len: number; example: Rune[] } | null {
  for (let len = 1; len <= MAX; len++) {
    const total = RUNES.length ** len;
    let best: Rune[] | null = null;
    for (let k = 0; k < total; k++) {
      const prog: Rune[] = []; let t = k;
      for (let j = 0; j < len; j++) { prog.push(RUNES[t % RUNES.length]); t = Math.floor(t / RUNES.length); }
      if (!run(lv, prog).reached) continue;
      // Para el ejemplo se prefiere una tira que enseñe «Repite» o la condición.
      if (!best || (!/[PC]/.test(best.join('')) && /[PC]/.test(prog.join('')))) best = prog;
    }
    if (best) return { len, example: best };
  }
  return null;
}

const OPT_CACHE = new Map<Level, { len: number; example: Rune[] }>();
export function optimalCached(lv: Level) {
  let o = OPT_CACHE.get(lv);
  if (!o) { o = optimal(lv) ?? { len: MAX, example: [] }; OPT_CACHE.set(lv, o); }
  return o;
}

export function qualityOf(lv: Level, prog: Rune[]): number {
  const r = run(lv, prog);
  if (!r.reached) {
    const d0 = Math.abs(lv.start[0] - lv.goal[0]) + Math.abs(lv.start[1] - lv.goal[1]);
    const d1 = Math.abs(r.x - lv.goal[0]) + Math.abs(r.y - lv.goal[1]);
    const frac = Math.max(0, Math.min(1, 1 - d1 / d0));
    return Math.round(50 * frac * 10) / 10;
  }
  const opt = optimalCached(lv).len;
  return 60 + (prog.length <= opt ? 40 : prog.length === opt + 1 ? 20 : 0);
}

// ───────────────────────────── Estilos propios ─────────────────────────────
let styleDone = false;
function injectStyle() {
  if (styleDone) return;
  styleDone = true;
  const s = document.createElement('style');
  s.textContent = `
.mg03-strip, .mg03-palette { display: flex; gap: 6px; justify-content: center; }
.mg03-strip .mg-slot, .mg03-palette .mg-piece { box-sizing: border-box; width: 72px; min-width: 72px; height: 64px; min-height: 64px; padding: 2px; position: relative; flex-direction: column; font: 600 12px/14px var(--font); text-align: center; }
.mg03-strip .mg-slot { cursor: pointer; }
.mg03-strip .mg-slot.filled { background: var(--paper); color: var(--text-ink); border-style: solid; border-color: var(--paper-shadow); }
.mg03-glyph { font: 800 22px/24px var(--font); }
.mg03-strip .mg-slot.active { border-color: var(--gold); box-shadow: 0 0 0 3px var(--gold); }
.mg03-strip .mg-slot.culprit { border-color: var(--warning); box-shadow: 0 0 0 3px var(--warning); }
.mg03-strip .mg-slot.culprit.blink { animation: mg03blink .4s step-end 4; }
@keyframes mg03blink { 50% { box-shadow: none; } }
.mg03-label { font: 600 14px/16px var(--font); color: var(--text-secondary); text-align: center; }
`;
  document.head.appendChild(s);
}

// ───────────────────────────── Minirreto ─────────────────────────────
export const create: GameFactory = (env: GameEnv): MiniGame => {
  injectStyle();
  const skin = env.skin;
  const lv = LEVELS[skin];
  const opt = optimalCached(lv);
  const CELL = 56, BW = COLS * CELL, BH = ROWS * CELL;
  const actorName = skin === 'a' ? 'La barca' : skin === 'b' ? 'El guardián' : 'La chispa';

  const root = h('div', 'mg-root mg03-root');
  const b = board(BW, BH);
  b.canvas.setAttribute('aria-label', 'Cuadrícula del autómata');
  const boardRow = h('div', 'mg-row mg-center');
  boardRow.appendChild(b.canvas);
  const stripLabel = h('div', 'mg03-label', 'Tira de runas (se leen de izquierda a derecha)');
  const strip = h('div', 'mg03-strip');
  const palette = h('div', 'mg03-palette');
  const goBtn = btn('¡Adelante!', () => void runPreview(), env, 'mg-btn primary');
  const clearBtn = btn('Quitar la última', () => {
    if (running || !prog.length) return;
    prog.pop(); env.sfx('UI_SELECT'); afterEdit();
  }, env, 'mg-btn');
  const actions = h('div', 'mg-row mg-center');
  actions.append(goBtn, clearBtn);
  root.append(boardRow, stripLabel, strip, palette, actions);

  let prog: Rune[] = [];
  let selected: Rune | null = null;
  let ghost = false;
  let running = false;
  let destroyed = false;
  let actor = { x: lv.start[0], y: lv.start[1], dir: lv.dir, hop: 0 };
  let activeSlot: number | null = null;
  let culprit: number | null = null;
  let reachedGlow = false;
  let trail: Cell[] = [];

  const slots: HTMLButtonElement[] = [];
  for (let i = 0; i < MAX; i++) {
    const s = h('button', 'mg-slot', undefined, { type: 'button' });
    s.addEventListener('click', () => onSlot(i));
    slots.push(s);
    strip.appendChild(s);
  }
  const palBtns = new Map<Rune, HTMLButtonElement>();
  for (const r of RUNES) {
    const pb = h('button', 'mg-piece', undefined, { type: 'button', 'aria-label': RUNE_NAME[r] });
    pb.append(h('span', 'mg03-glyph', RUNE_GLYPH[r]), h('span', '', RUNE_SHORT[r]));
    pb.addEventListener('click', () => onPalette(r));
    palBtns.set(r, pb);
    palette.appendChild(pb);
  }

  function onPalette(r: Rune) {
    if (running || destroyed) return;
    env.activity();
    selected = selected === r ? null : r;
    env.sfx('UI_SELECT');
    if (selected && prog.length < MAX) env.hint(null);
    refresh();
  }

  function onSlot(i: number) {
    if (running || destroyed) return;
    env.activity();
    if (i < prog.length) {
      if (selected) { prog[i] = selected; env.sfx('PIECE_PLACE'); }
      else { prog.splice(i, 1); env.sfx('UI_SELECT'); }
      afterEdit();
      return;
    }
    if (!selected) { env.hint('Toca primero una runa de abajo y luego un hueco.'); env.sfx('UI_HINT'); slots[i].classList.add('missing'); return; }
    if (prog.length >= MAX) { env.hint('La tira ya tiene seis runas: toca una para quitarla.'); env.sfx('UI_HINT'); return; }
    prog.push(selected); // la tira no deja huecos: se coloca al final
    env.sfx('PIECE_PLACE');
    afterEdit();
  }

  function afterEdit() {
    culprit = null; activeSlot = null; reachedGlow = false; trail = [];
    actor = { x: lv.start[0], y: lv.start[1], dir: lv.dir, hop: 0 };
    refresh();
  }

  function refresh() {
    slots.forEach((s, i) => {
      const r = prog[i];
      s.replaceChildren();
      s.className = 'mg-slot';
      if (r) {
        s.classList.add('filled');
        s.append(h('span', 'mg03-glyph', RUNE_GLYPH[r]), h('span', '', RUNE_SHORT[r]));
        s.setAttribute('aria-label', `Runa ${i + 1}: ${RUNE_NAME[r]}`);
      } else {
        s.setAttribute('aria-label', `Hueco ${i + 1}`);
        if (selected && i === prog.length) s.classList.add('compatible');
      }
      if (env.visualHelp) s.append(h('span', 'mg-num', String(i + 1)));
      if (activeSlot === i) s.classList.add('active');
      if (culprit === i) s.classList.add('culprit', ...(env.reducedMotion ? [] : ['blink']));
    });
    for (const [r, pb] of palBtns) { pb.classList.toggle('selected', selected === r); pb.setAttribute('aria-pressed', String(selected === r)); }
    goBtn.disabled = running || prog.length === 0;
    clearBtn.disabled = running || prog.length === 0;
    draw();
  }

  function draw(t = 0) {
    const ctx = b.ctx;
    b.clear();
    // Fondo por ambientación
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const x0 = x * CELL, y0 = y * CELL, odd = (x + y) % 2 === 1;
      if (skin === 'a') {
        rect(ctx, x0, y0, CELL, CELL, odd ? PAL.water : shade(PAL.water, 0.08));
        rect(ctx, x0 + 10 + Math.round(Math.sin(t * 2 + x + y) * 3), y0 + 20, 14, 2, PAL.waterLight);
      } else if (skin === 'b') {
        rect(ctx, x0, y0, CELL, CELL, odd ? PAL.grass : PAL.grassDark);
        rect(ctx, x0 + 8, y0 + 40, 3, 6, PAL.grassLight); rect(ctx, x0 + 40, y0 + 12, 3, 5, PAL.grassLight);
      } else {
        rect(ctx, x0, y0, CELL, CELL, odd ? '#2B2248' : '#352A5A');
        ctx.strokeStyle = 'rgba(77,221,224,.35)'; ctx.lineWidth = 2;
        ctx.strokeRect(x0 + 8, y0 + 8, CELL - 16, CELL - 16);
      }
    }
    ctx.strokeStyle = 'rgba(255,255,255,.15)'; ctx.lineWidth = 1;
    for (let x = 1; x < COLS; x++) { ctx.beginPath(); ctx.moveTo(x * CELL + 0.5, 0); ctx.lineTo(x * CELL + 0.5, BH); ctx.stroke(); }
    for (let y = 1; y < ROWS; y++) { ctx.beginPath(); ctx.moveTo(0, y * CELL + 0.5); ctx.lineTo(BW, y * CELL + 0.5); ctx.stroke(); }
    // Rocas
    for (const [rx, ry] of lv.rocks) {
      const cx = rx * CELL + CELL / 2, cy = ry * CELL + CELL / 2;
      poly(ctx, [[cx - 22, cy + 18], [cx - 16, cy - 12], [cx - 2, cy - 22], [cx + 16, cy - 14], [cx + 22, cy + 18]], PAL.stoneDark);
      poly(ctx, [[cx - 17, cy + 13], [cx - 12, cy - 9], [cx - 2, cy - 17], [cx + 12, cy - 10], [cx + 16, cy + 13]], PAL.stone);
      rect(ctx, cx - 8, cy - 12, 8, 3, PAL.stoneLight);
    }
    // Meta
    const gx = lv.goal[0] * CELL + CELL / 2, gy = lv.goal[1] * CELL + CELL / 2;
    if (skin === 'a') {
      rect(ctx, gx - 24, gy + 6, 48, 14, PAL.wood); rect(ctx, gx - 24, gy + 6, 48, 3, shade(PAL.wood, 0.3));
      for (let i = 0; i < 4; i++) rect(ctx, gx - 22 + i * 12, gy + 6, 2, 14, PAL.woodDark);
      drawGem(ctx, 'emerald', gx, gy - 10, 10);
    } else if (skin === 'b') {
      rect(ctx, gx - 18, gy + 4, 36, 18, PAL.stoneLight); rect(ctx, gx - 22, gy + 18, 44, 6, PAL.stone);
      drawGem(ctx, 'turquoise', gx, gy - 8, 10);
    } else {
      rect(ctx, gx - 14, gy + 8, 28, 14, PAL.stoneLight);
      drawGem(ctx, 'sapphire', gx, gy - 6, 11);
    }
    if (reachedGlow) { ctx.globalAlpha = 0.35; disc(ctx, gx, gy - 6, 26, PAL.gold); ctx.globalAlpha = 1; }
    // Camino del ejemplo (fantasma)
    if (ghost && opt.example.length) {
      const ex = run(lv, opt.example);
      ctx.setLineDash([6, 5]); ctx.strokeStyle = PAL.cyan; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(lv.start[0] * CELL + CELL / 2, lv.start[1] * CELL + CELL / 2);
      for (const s of ex.steps) ctx.lineTo(s.x * CELL + CELL / 2, s.y * CELL + CELL / 2);
      ctx.stroke(); ctx.setLineDash([]);
      const text = 'Ejemplo: ' + opt.example.map((r) => RUNE_SHORT[r]).join(' · ');
      ctx.font = '700 12px sans-serif';
      const w = Math.min(BW - 8, ctx.measureText(text).width + 12);
      ctx.fillStyle = 'rgba(23,19,46,.85)'; ctx.fillRect(4, BH - 24, w, 20);
      ctx.fillStyle = PAL.cyan; ctx.fillText(text, 10, BH - 9, BW - 20);
    }
    // Rastro numerado (movimiento reducido)
    trail.forEach(([x, y], i) => {
      disc(ctx, x * CELL + 12, y * CELL + 12, 8, PAL.gold);
      ctx.fillStyle = PAL.ink; ctx.font = '700 10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), x * CELL + 12, y * CELL + 16); ctx.textAlign = 'left';
    });
    // Autómata
    const ax = actor.x * CELL + CELL / 2, ay = actor.y * CELL + CELL / 2 - actor.hop * 14;
    if (skin === 'a') {
      poly(ctx, [[ax - 20, ay - 2], [ax + 20, ay - 2], [ax + 14, ay + 12], [ax - 14, ay + 12]], PAL.wood);
      rect(ctx, ax - 20, ay - 4, 40, 3, shade(PAL.wood, 0.3));
      rect(ctx, ax - 1, ay - 24, 2, 22, PAL.woodDark);
      poly(ctx, [[ax + 1, ay - 24], [ax + 14, ay - 10], [ax + 1, ay - 8]], PAL.paper);
      disc(ctx, ax - 8, ay + 4, 3, PAL.cyan);
    } else if (skin === 'b') {
      drawGuardian(ctx, ax - 17, ay - 22, 1, reachedGlow);
    } else {
      ctx.globalAlpha = 0.35; disc(ctx, ax, ay, 16, PAL.cyan); ctx.globalAlpha = 1;
      disc(ctx, ax, ay, 8, '#BFF7F8'); disc(ctx, ax, ay, 3, PAL.white);
    }
    // Flecha de dirección
    const d = actor.dir, fx = ax + DX[d] * 24, fy = ay + DY[d] * 24, px_ = -DY[d], py_ = DX[d];
    poly(ctx, [[fx + DX[d] * 6, fy + DY[d] * 6], [fx + px_ * 6, fy + py_ * 6], [fx - px_ * 6, fy - py_ * 6]], PAL.gold);
  }

  async function play(signal?: { skipped: boolean }) {
    const r = run(lv, prog);
    actor = { x: lv.start[0], y: lv.start[1], dir: lv.dir, hop: 0 };
    culprit = null; reachedGlow = false; trail = [];
    if (env.reducedMotion) {
      trail = r.steps.filter((s) => s.kind !== 'turn').map((s) => [s.x, s.y] as Cell);
      const last = r.steps[r.steps.length - 1];
      if (last) actor = { x: last.x, y: last.y, dir: last.dir, hop: 0 };
    } else {
      for (const s of r.steps) {
        activeSlot = s.i; refresh();
        const from = { ...actor };
        await animate(350, (t) => {
          actor = {
            x: from.x + (s.x - from.x) * t, y: from.y + (s.y - from.y) * t,
            dir: t < 0.5 ? from.dir : s.dir, hop: s.kind === 'jump' ? Math.sin(Math.PI * t) : 0,
          };
          draw(performance.now() / 1000);
        }, env, signal);
        if (destroyed) return r;
      }
    }
    activeSlot = null;
    if (r.crashAt !== null) culprit = r.crashAt;
    reachedGlow = r.reached;
    refresh();
    return r;
  }

  async function runPreview() {
    if (running || destroyed || !prog.length) return;
    running = true; selected = null; refresh();
    env.sfx('PREVIEW_START');
    const r = await play();
    running = false;
    if (destroyed) return;
    if (r.reached) {
      env.sfx('PUZZLE_COMPLETE');
      const extra = prog.length - opt.len;
      env.hint(extra <= 0 ? '¡Llegó, y con las runas justas!' : `¡Llegó! ¿Podrías lograrlo con ${extra === 1 ? 'una runa' : 'menos runas'} menos?`);
    } else if (r.crashAt !== null) {
      env.hint(`${actorName} se para en la runa ${r.crashAt + 1}: ¿saltar, girar o repetir?`);
    } else {
      env.hint(`${actorName} se queda a medio camino: añade runas o prueba «Repite ×2».`);
    }
    refresh();
  }

  let demoDone = false;
  function maybeDemo() {
    if (demoDone || !root.isConnected) return;
    demoDone = true;
    const first = palBtns.get('F')!;
    let x = 0, y = 0, e: HTMLElement | null = first;
    while (e && e !== root) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent as HTMLElement | null; }
    demoHand(root, x + first.offsetWidth / 2 - 10, y + first.offsetHeight / 2, env);
  }
  requestAnimationFrame(() => maybeDemo());

  let timer = 0;
  const idle = () => {
    if (destroyed) return;
    if (!running && root.isConnected) draw(performance.now() / 1000);
    timer = window.setTimeout(() => requestAnimationFrame(idle), 150);
  };
  if (!env.reducedMotion) idle();

  refresh();

  return {
    el: root,
    showExample() { ghost = true; env.sfx('UI_HINT'); draw(); },
    resetPiece() { if (running) return; prog = []; selected = null; ghost = false; env.hint(null); afterEdit(); },
    quality: () => qualityOf(lv, prog),
    isComplete: () => run(lv, prog).reached,
    async celebrate(signal) {
      running = true; refresh();
      await play(signal);
      if (!signal.skipped && !destroyed) await sleep(500, signal);
      running = false;
      if (!destroyed) refresh();
    },
    onShow() { maybeDemo(); draw(); },
    destroy() { destroyed = true; clearTimeout(timer); root.remove(); },
  };
};
