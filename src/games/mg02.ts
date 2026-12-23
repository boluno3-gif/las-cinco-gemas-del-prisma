// MG02 «Planea el paso» · Estratega (C02) · plantilla T02 «Construir y probar».
// Tablero lateral 6×4: el jugador coloca piezas y «Probar» hace correr al
// personaje solo. La simulación es determinista y la calidad se calcula sobre
// el tablero actual, sin depender de haber pulsado «Probar».
import type { GameFactory, GameEnv, MiniGame } from './types';
import { h, btn, board, singlePointer, animate, sleep, demoHand } from './common';
import { PAL, rect, disc, poly, shade } from '../art/pixel';
import { drawHero, drawGrisvald, drawGem, drawPrism } from '../art/sprites';

export type PieceKind = 'plataforma' | 'muelle' | 'puente' | 'escalera';
export const PIECES: PieceKind[] = ['plataforma', 'muelle', 'puente', 'escalera'];
const PIECE_LABEL: Record<PieceKind, string> = { plataforma: 'Plataforma', muelle: 'Muelle', puente: 'Puente', escalera: 'Escalera' };

export const COLS = 6, ROWS = 4, CELL = 64;
type Cell = [number, number];

export interface Level {
  ground: string;           // fila 3: G suelo, W agua, X grieta
  rocks: Cell[];
  start: Cell;
  goal: Cell;
  gem: Cell;
  solution: { kind: PieceKind; at: Cell }[];
}

// Cada mapa pide una combinación distinta de piezas (hay más soluciones válidas):
//  a (río): la gema flota sobre el agua → muelle + puente.
//  b (muro de la torre): escalones de roca, sin agua → muelle + plataforma.
//  final (cima): grieta de tres casillas → escalera + plataforma + puente.
export const LEVELS: Record<'a' | 'b' | 'final', Level> = {
  a: { ground: 'GGWGGG', rocks: [], start: [0, 2], goal: [5, 2], gem: [2, 0],
    solution: [{ kind: 'muelle', at: [1, 2] }, { kind: 'puente', at: [2, 3] }] },
  b: { ground: 'GGGGGG', rocks: [[3, 2], [4, 2], [4, 1], [5, 2], [5, 1]], start: [0, 2], goal: [5, 0], gem: [3, 0],
    solution: [{ kind: 'muelle', at: [2, 2] }, { kind: 'plataforma', at: [3, 1] }] },
  final: { ground: 'GXXXGG', rocks: [], start: [0, 2], goal: [5, 2], gem: [2, 1],
    solution: [{ kind: 'escalera', at: [1, 2] }, { kind: 'plataforma', at: [2, 2] }, { kind: 'puente', at: [3, 3] }] },
};

export type Placement = Map<string, PieceKind>;
const key = (x: number, y: number) => `${x},${y}`;
const same = (a: Cell, x: number, y: number) => a[0] === x && a[1] === y;

export type StopReason = 'goal' | 'water' | 'gap' | 'rock' | 'edge' | 'limit';
export interface SimResult { path: Cell[]; reached: boolean; gem: boolean; stop: StopReason }

function isRock(lv: Level, x: number, y: number) { return lv.rocks.some((r) => same(r, x, y)); }

export function isSolid(lv: Level, pl: Placement, x: number, y: number): boolean {
  if (x < 0 || x >= COLS || y < 0 || y >= ROWS) return false;
  if (isRock(lv, x, y)) return true;
  const p = pl.get(key(x, y));
  if (p === 'plataforma') return true;
  if (y === ROWS - 1) return lv.ground[x] === 'G' || p === 'puente';
  return false;
}

/** Simulación por pasos (ver documento): caer, muelle, escalera, avanzar. */
export function simulate(lv: Level, pl: Placement): SimResult {
  let [x, y] = lv.start;
  const path: Cell[] = [[x, y]];
  let gem = same(lv.gem, x, y);
  const piece = (a: number, b: number) => pl.get(key(a, b));
  const supported = (a: number, b: number) => piece(a, b) === 'escalera' || isSolid(lv, pl, a, b + 1) || piece(a, b + 1) === 'escalera';
  const free = (a: number, b: number) => a >= 0 && a < COLS && b >= 0 && b < ROWS && !isSolid(lv, pl, a, b);
  const move = (a: number, b: number) => { x = a; y = b; path.push([x, y]); if (same(lv.gem, x, y)) gem = true; };
  for (let step = 0; step < 40; step++) {
    if (same(lv.goal, x, y)) return { path, reached: true, gem, stop: 'goal' };
    if (!supported(x, y)) {
      if (y + 1 >= ROWS - 1 && !isSolid(lv, pl, x, ROWS - 1)) {
        move(x, ROWS - 1);
        return { path, reached: false, gem, stop: lv.ground[x] === 'X' ? 'gap' : 'water' };
      }
      move(x, y + 1);
      continue;
    }
    if (piece(x, y) === 'muelle') {
      if (free(x + 1, y - 2)) { move(x + 1, y - 2); continue; }
      if (free(x + 1, y - 1)) { move(x + 1, y - 1); continue; }
      return { path, reached: false, gem, stop: x + 1 >= COLS ? 'edge' : 'rock' };
    }
    if (piece(x, y) === 'escalera' && free(x, y - 1)) { move(x, y - 1); continue; }
    if (x + 1 >= COLS) return { path, reached: false, gem, stop: 'edge' };
    if (isSolid(lv, pl, x + 1, y)) return { path, reached: false, gem, stop: 'rock' };
    move(x + 1, y);
  }
  if (same(lv.goal, x, y)) return { path, reached: true, gem, stop: 'goal' };
  return { path, reached: false, gem, stop: 'limit' };
}

export function qualityOf(lv: Level, pl: Placement): number {
  const r = simulate(lv, pl);
  let q = 0;
  if (r.reached) q += 50;
  if (r.gem) q += 30;
  if (pl.size >= 1 && pl.size <= 3) q += 20;
  return q;
}

/** Motivo por el que una pieza no cabe en una casilla (null si cabe). */
export function placementProblem(lv: Level, pl: Placement, kind: PieceKind, x: number, y: number): string | null {
  if (same(lv.goal, x, y)) return 'La meta tiene que quedar libre.';
  if (isRock(lv, x, y)) return 'Ahí ya hay roca firme.';
  const other = pl.get(key(x, y));
  if (other) return 'Esa casilla ya tiene pieza.';
  if (kind === 'puente') {
    if (!/[WX]/.test(lv.ground)) return 'Aquí no hay agua ni grieta que cruzar.';
    if (y !== ROWS - 1 || lv.ground[x] === 'G') return lv.ground.includes('X') ? 'El puente va sobre la grieta del suelo.' : 'El puente va sobre el agua del suelo.';
    return null;
  }
  if (y === ROWS - 1) return 'Esa pieza va en el aire, encima del suelo.';
  if (kind === 'plataforma' && same(lv.start, x, y)) return 'Ahí empieza el camino: déjalo libre.';
  if (kind === 'muelle' && !isSolid(lv, pl, x, y + 1)) return 'El muelle necesita algo firme debajo.';
  return null;
}

// ───────────────────────────── Dibujo ─────────────────────────────
type Ctx = CanvasRenderingContext2D;

export function drawPiece(ctx: Ctx, kind: PieceKind, x: number, y: number, s = CELL) {
  const u = s / 16;
  switch (kind) {
    case 'plataforma':
      rect(ctx, x + u, y + u, s - 2 * u, s - 2 * u, PAL.wood);
      for (let i = 0; i < 4; i++) rect(ctx, x + u, y + u + i * 3.5 * u, s - 2 * u, u * 0.7, PAL.woodDark);
      rect(ctx, x + u, y + u, s - 2 * u, u, shade(PAL.wood, 0.35));
      break;
    case 'muelle':
      rect(ctx, x + 3 * u, y + 14 * u, 10 * u, 2 * u, PAL.stoneDark);
      for (let i = 0; i < 4; i++) rect(ctx, x + (i % 2 ? 5 : 4) * u, y + (11 - i * 2.2) * u, 7 * u, u, '#B8B0CC');
      rect(ctx, x + 2 * u, y + 4 * u, 12 * u, 2 * u, PAL.coral);
      rect(ctx, x + 2 * u, y + 4 * u, 12 * u, 0.6 * u, shade(PAL.coral, 0.4));
      break;
    case 'puente':
      rect(ctx, x, y, s, 4 * u, PAL.wood);
      for (let i = 0; i < 8; i++) rect(ctx, x + i * 2 * u, y, 0.6 * u, 4 * u, PAL.woodDark);
      rect(ctx, x, y + 4 * u, s, u, PAL.woodDark);
      break;
    case 'escalera':
      rect(ctx, x + 3 * u, y, 1.5 * u, s, PAL.woodDark);
      rect(ctx, x + 11.5 * u, y, 1.5 * u, s, PAL.woodDark);
      for (let i = 0; i < 5; i++) rect(ctx, x + 3 * u, y + (1.5 + i * 3.2) * u, 10 * u, 1.2 * u, PAL.wood);
      break;
  }
}

const SKY: Record<'a' | 'b' | 'final', string[]> = {
  a: ['#5C8FD6', '#7FB6F2', '#A9D2F5'],
  b: ['#2B2248', '#3A3158', '#463C66'],
  final: ['#1B1440', '#2A1B5C', '#5C3394'],
};

// ───────────────────────────── Minirreto ─────────────────────────────
export const create: GameFactory = (env: GameEnv): MiniGame => {
  const skin = env.skin;
  const lv = LEVELS[skin];
  const who = skin === 'final' ? 'La Sombra' : 'El héroe';
  const BW = COLS * CELL, BH = ROWS * CELL;

  const root = h('div', 'mg-root mg02-root');
  const note = h('div', 'mg-note', skin === 'final'
    ? 'Coloca piezas para guiar a la Sombra hasta el Prisma. Toca una pieza y luego una casilla.'
    : 'Coloca piezas para que llegue a la meta. Toca una pieza y luego una casilla.');
  const b = board(BW, BH);
  b.canvas.classList.add('mg02-board');
  b.canvas.setAttribute('aria-label', 'Tablero del paso');
  const tray = h('div', 'mg-tray');
  const runBtn = btn('Probar', () => void runPreview(), env, 'mg-btn primary mg02-run');
  const status = h('div', 'mg-note mg02-status');
  const actions = h('div', 'mg-row mg-center');
  actions.append(runBtn, status);
  root.append(note, b.canvas, tray, actions);

  const placed: Placement = new Map();
  let selected: { kind: PieceKind; from: Cell | null } | null = null;
  let ghost = false;
  let running = false;
  let actor: { x: number; y: number; pose: 'idle' | 'cheer' | 'use' } = { x: lv.start[0], y: lv.start[1], pose: 'idle' };
  let trail: Cell[] = [];
  let gemTaken = false;
  let destroyed = false;

  const trayBtns = new Map<PieceKind, HTMLButtonElement>();
  for (const kind of PIECES) {
    const tb = h('button', 'mg-piece', undefined, { type: 'button', 'aria-label': PIECE_LABEL[kind] });
    const icon = board(40, 40, 2, 'mg02-icon');
    drawPiece(icon.ctx, kind, 0, 0, 40);
    tb.append(icon.canvas, h('span', '', PIECE_LABEL[kind]));
    tb.addEventListener('click', () => onTray(kind));
    trayBtns.set(kind, tb);
    tray.appendChild(tb);
  }

  function placedAt(kind: PieceKind): Cell | null {
    for (const [k, v] of placed) if (v === kind) { const [x, y] = k.split(',').map(Number); return [x, y]; }
    return null;
  }

  function onTray(kind: PieceKind) {
    if (running || destroyed) return;
    env.activity();
    const at = placedAt(kind);
    if (at) {
      // Devolver a la bandeja y dejarla seleccionada para volver a colocarla.
      placed.delete(key(at[0], at[1]));
      selected = { kind, from: null };
      env.sfx('UI_SELECT');
    } else if (selected?.kind === kind) {
      selected = null;
      env.sfx('UI_SELECT');
    } else {
      selected = { kind, from: null };
      env.sfx('UI_SELECT');
    }
    resetActor();
    refresh();
  }

  singlePointer(b.canvas, {
    down: (e) => {
      if (running || destroyed) return;
      const p = b.toLocal(e);
      const x = Math.floor(p.x / CELL), y = Math.floor(p.y / CELL);
      if (x < 0 || x >= COLS || y < 0 || y >= ROWS) return;
      onCell(x, y);
    },
  });

  function onCell(x: number, y: number) {
    env.activity();
    const here = placed.get(key(x, y));
    if (here) {
      if (selected?.from && same(selected.from, x, y)) selected = null;
      else selected = { kind: here, from: [x, y] };
      env.sfx('UI_SELECT');
      refresh();
      return;
    }
    if (!selected) { env.hint('Toca primero una pieza de la bandeja.'); env.sfx('UI_HINT'); return; }
    // Comprobación sin la propia pieza (si se está moviendo).
    const trial: Placement = new Map(placed);
    if (selected.from) trial.delete(key(selected.from[0], selected.from[1]));
    const problem = placementProblem(lv, trial, selected.kind, x, y);
    if (problem) { env.hint(problem); env.sfx('UI_HINT'); refresh(); return; }
    trial.set(key(x, y), selected.kind);
    placed.clear();
    for (const [k, v] of trial) placed.set(k, v);
    selected = null;
    env.hint(null);
    env.sfx('PIECE_PLACE');
    resetActor();
    refresh();
  }

  function resetActor() { actor = { x: lv.start[0], y: lv.start[1], pose: 'idle' }; trail = []; gemTaken = false; }

  function refresh() {
    for (const [kind, tb] of trayBtns) {
      tb.classList.toggle('used', !!placedAt(kind) && !(selected?.kind === kind));
      tb.classList.toggle('selected', selected?.kind === kind);
      tb.setAttribute('aria-pressed', String(selected?.kind === kind));
    }
    status.textContent = `Piezas: ${placed.size} de 4`;
    runBtn.disabled = running;
    draw();
  }

  function compatibleCells(): Set<string> {
    const out = new Set<string>();
    if (!selected) return out;
    const trial: Placement = new Map(placed);
    if (selected.from) trial.delete(key(selected.from[0], selected.from[1]));
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (!placementProblem(lv, trial, selected.kind, x, y)) out.add(key(x, y));
    return out;
  }

  function draw(t = 0) {
    const ctx = b.ctx;
    b.clear();
    const sky = SKY[skin];
    sky.forEach((c, i) => rect(ctx, 0, (i * BH) / sky.length, BW, BH / sky.length + 1, c));
    if (skin === 'b') for (let y = 0; y < 3; y++) for (let x = 0; x < 12; x++) {
      ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.strokeRect(x * 32 + (y % 2) * 16, y * 64, 32, 32);
    }
    if (skin === 'final') for (let i = 0; i < 18; i++) rect(ctx, (i * 71) % BW, (i * 37) % 150, 2, 2, PAL.secondary);
    // Suelo
    for (let x = 0; x < COLS; x++) {
      const gx = x * CELL, gy = (ROWS - 1) * CELL, g = lv.ground[x];
      if (g === 'G') {
        const top = skin === 'a' ? PAL.grass : skin === 'b' ? PAL.stoneLight : '#9C8FD0';
        const body = skin === 'a' ? '#7A5232' : skin === 'b' ? PAL.stone : '#5C4E94';
        rect(ctx, gx, gy, CELL, CELL, body);
        rect(ctx, gx, gy, CELL, 8, top);
        for (let i = 0; i < 4; i++) rect(ctx, gx + 6 + i * 15, gy + 20 + (i % 2) * 18, 6, 4, shade(body, -0.25));
      } else if (g === 'W') {
        rect(ctx, gx, gy + 10, CELL, CELL - 10, PAL.water);
        for (let i = 0; i < 3; i++) rect(ctx, gx + 6 + i * 20 + Math.round(Math.sin(t * 3 + i) * 3), gy + 18 + i * 12, 12, 2, PAL.waterLight);
      } else {
        rect(ctx, gx, gy, CELL, CELL, '#0E0A1E');
        rect(ctx, gx, gy, 6, CELL, PAL.stoneDark); rect(ctx, gx + CELL - 6, gy, 6, CELL, PAL.stoneDark);
      }
    }
    // Rocas
    for (const [rx, ry] of lv.rocks) {
      const x0 = rx * CELL, y0 = ry * CELL;
      rect(ctx, x0, y0, CELL, CELL, PAL.stone);
      rect(ctx, x0, y0, CELL, 6, skin === 'a' ? PAL.grass : PAL.stoneLight);
      rect(ctx, x0 + CELL - 6, y0, 6, CELL, PAL.stoneDark);
      rect(ctx, x0 + 12, y0 + 22, 14, 8, PAL.stoneDark); rect(ctx, x0 + 34, y0 + 40, 12, 6, PAL.stoneDark);
    }
    // Ayuda visual: casillas numeradas
    if (env.visualHelp) {
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '600 10px sans-serif';
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) ctx.fillText(String(y * COLS + x + 1), x * CELL + 3, y * CELL + 11);
    }
    // Rejilla sutil
    ctx.strokeStyle = 'rgba(255,255,255,.10)'; ctx.lineWidth = 1;
    for (let x = 1; x < COLS; x++) { ctx.beginPath(); ctx.moveTo(x * CELL + 0.5, 0); ctx.lineTo(x * CELL + 0.5, BH); ctx.stroke(); }
    for (let y = 1; y < ROWS; y++) { ctx.beginPath(); ctx.moveTo(0, y * CELL + 0.5); ctx.lineTo(BW, y * CELL + 0.5); ctx.stroke(); }
    // Meta
    const [gx, gy] = lv.goal;
    const mx = gx * CELL + CELL / 2, my = gy * CELL + CELL / 2;
    if (skin === 'a') {
      rect(ctx, mx - 2, my - 26, 4, 56, PAL.woodDark);
      poly(ctx, [[mx + 2, my - 26], [mx + 26, my - 18], [mx + 2, my - 10]], PAL.gemEmerald);
    } else if (skin === 'b') {
      ctx.fillStyle = PAL.violet; ctx.beginPath(); ctx.ellipse(mx, my + 2, 20, 28, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PAL.cyan; ctx.beginPath(); ctx.ellipse(mx, my + 2, 13, 21, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#BFF7F8'; ctx.beginPath(); ctx.ellipse(mx, my + 2, 6, 12, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      drawPrism(ctx, mx, my + 4, 18, 'broken', t);
    }
    // Gema / chispa
    if (!gemTaken) {
      const [ex, ey] = lv.gem;
      const cx = ex * CELL + CELL / 2, cy = ey * CELL + CELL / 2 + Math.round(Math.sin(t * 4) * 2);
      if (skin === 'final') { ctx.globalAlpha = 0.35; disc(ctx, cx, cy, 14, PAL.cyan); ctx.globalAlpha = 1; disc(ctx, cx, cy, 7, '#BFF7F8'); disc(ctx, cx, cy, 3, PAL.white); }
      else drawGem(ctx, skin === 'a' ? 'emerald' : 'sapphire', cx, cy, 13);
    }
    // Ejemplo fantasma
    if (ghost) {
      for (const s of lv.solution) {
        if (placed.get(key(s.at[0], s.at[1])) === s.kind) continue;
        ctx.globalAlpha = 0.4; drawPiece(ctx, s.kind, s.at[0] * CELL, s.at[1] * CELL); ctx.globalAlpha = 1;
        ctx.setLineDash([5, 4]); ctx.strokeStyle = PAL.cyan; ctx.lineWidth = 2;
        ctx.strokeRect(s.at[0] * CELL + 2, s.at[1] * CELL + 2, CELL - 4, CELL - 4); ctx.setLineDash([]);
      }
    }
    // Piezas
    for (const [k, kind] of placed) {
      const [x, y] = k.split(',').map(Number);
      drawPiece(ctx, kind, x * CELL, y * CELL);
      if (selected?.from && same(selected.from, x, y)) {
        ctx.strokeStyle = PAL.cyan; ctx.lineWidth = 3; ctx.strokeRect(x * CELL + 2, y * CELL + 2, CELL - 4, CELL - 4);
      }
    }
    // Casillas compatibles con la pieza seleccionada
    if (selected && !running) {
      ctx.strokeStyle = 'rgba(77,221,224,.8)'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
      for (const k of compatibleCells()) { const [x, y] = k.split(',').map(Number); ctx.strokeRect(x * CELL + 5, y * CELL + 5, CELL - 10, CELL - 10); }
      ctx.setLineDash([]);
    }
    // Rastro numerado (movimiento reducido)
    trail.forEach(([x, y], i) => {
      disc(ctx, x * CELL + CELL / 2, y * CELL + CELL - 10, 7, PAL.gold);
      ctx.fillStyle = PAL.ink; ctx.font = '700 9px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), x * CELL + CELL / 2, y * CELL + CELL - 7); ctx.textAlign = 'left';
    });
    // Personaje
    const ax = actor.x * CELL, ay = actor.y * CELL;
    if (skin === 'final') drawGrisvald(ctx, ax + 21, ay + 12, 1.5, false, true);
    else drawHero(ctx, env.hero, ax + 16, ay + 16, 2, actor.pose);
  }

  /** Recorre la simulación. Devuelve el resultado; se puede cortar con signal. */
  async function play(signal?: { skipped: boolean }) {
    const r = simulate(lv, placed);
    resetActor();
    if (env.reducedMotion) {
      trail = r.path.slice();
      const last = r.path[r.path.length - 1];
      actor = { x: last[0], y: last[1], pose: r.reached ? 'cheer' : 'idle' };
      gemTaken = r.gem;
      draw();
      return r;
    }
    for (let i = 1; i < r.path.length; i++) {
      const [x0, y0] = r.path[i - 1], [x1, y1] = r.path[i];
      await animate(200, (t) => {
        actor = { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, pose: 'idle' };
        if (t >= 1 && same(lv.gem, x1, y1)) gemTaken = true;
        draw(performance.now() / 1000);
      }, env, signal);
      if (destroyed) return r;
    }
    const last = r.path[r.path.length - 1];
    actor = { x: last[0], y: last[1], pose: r.reached ? 'cheer' : 'idle' };
    gemTaken = r.gem;
    draw();
    return r;
  }

  async function runPreview() {
    if (running || destroyed) return;
    running = true;
    selected = null;
    refresh();
    env.sfx('PREVIEW_START');
    const r = await play();
    running = false;
    if (destroyed) return;
    if (r.reached) env.sfx('PUZZLE_COMPLETE');
    env.hint(hintFor(r));
    refresh();
  }

  function hintFor(r: SimResult): string {
    if (r.reached && r.gem) return '¡Llegó y con la gema! Puedes darlo por terminado.';
    if (r.reached) return '¡Llegó! ¿Y si pasara por la gema?';
    switch (r.stop) {
      case 'water': return `${who} se para junto al agua: ¿qué pieza le deja cruzar?`;
      case 'gap': return `${who} cae por la grieta: ¿qué pieza le deja cruzar?`;
      case 'rock': return 'Una roca le corta el paso: ¿qué pieza le ayuda a subir?';
      default: return 'Aún no llega: prueba otra pieza en el camino.';
    }
  }

  // Mano demostrativa sobre la primera pieza, solo la primera vez.
  let demoDone = false;
  function maybeDemo() {
    if (demoDone || !root.isConnected) return;
    demoDone = true;
    const first = trayBtns.get(PIECES[0])!;
    let x = 0, y = 0, e: HTMLElement | null = first;
    while (e && e !== root) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent as HTMLElement | null; }
    demoHand(root, x + first.offsetWidth / 2 - 10, y + first.offsetHeight / 2, env);
  }
  requestAnimationFrame(() => maybeDemo());

  // Brillo suave de agua y gema cuando hay movimiento.
  let raf = 0;
  const idle = () => {
    if (destroyed) return;
    if (!running && root.isConnected) draw(performance.now() / 1000);
    raf = window.setTimeout(() => requestAnimationFrame(idle), 120);
  };
  if (!env.reducedMotion) idle();

  refresh();

  return {
    el: root,
    showExample() { ghost = true; env.sfx('UI_HINT'); draw(); },
    resetPiece() {
      if (running) return;
      placed.clear(); selected = null; ghost = false; resetActor(); env.hint(null); refresh();
    },
    quality: () => qualityOf(lv, placed),
    isComplete: () => simulate(lv, placed).reached,
    async celebrate(signal) {
      running = true; refresh();
      await play(signal);
      if (!signal.skipped && !destroyed) await sleep(500, signal);
      running = false;
      if (!destroyed) refresh();
    },
    onShow() { maybeDemo(); draw(); },
    destroy() { destroyed = true; clearTimeout(raf); root.remove(); },
  };
};
