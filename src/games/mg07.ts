// MG07 «El torno de piedra» · Escultor (C07) · plantilla T04 «Tallar volumen».
// Un bloque gira en el torno; el jugador desliza el dedo por el borde y quita
// piedra (solo quita). Calidad pura sobre el perfil tallado frente al modelo.
import type { GameFactory, GameEnv } from './types';
import type { Pt } from './common';
import { h, btn, board, strokeInput, animate, demoHand, clamp } from './common';
import { PAL, rect, disc, poly, shade, hash2 } from '../art/pixel';
import { drawHero, drawGem } from '../art/sprites';
import type { GemId } from '../content/story';

const BW = 472, BH = 400;
export const ROWS = 48;
export const R0 = 90;
const MIN_R = 4;
const AXIS = 150, TOP = 40, ROW_H = 6;
const M_AXIS = 380, M_TOP = 120, M_ROW = 3, M_SCALE = 0.5;

interface Skin { model: string; target: string }
const SKINS: Record<GameEnv['skin'], Skin> = {
  a: { model: 'Llave', target: 'la cerradura' },
  b: { model: 'Pilar', target: 'el puente' },
  final: { model: 'Pedestal', target: 'las gemas' },
};

/** Perfiles de referencia: radio por fila, de arriba abajo. */
export function referenceProfile(skin: GameEnv['skin']): number[] {
  const out: number[] = [];
  for (let i = 0; i < ROWS; i++) {
    let r: number;
    if (skin === 'a') {
      // Llave: mango redondo, collar, caña fina y paletón.
      if (i <= 13) r = Math.max(22, 68 * Math.sqrt(Math.max(0, 1 - ((i - 6.5) / 7.5) ** 2)));
      else if (i <= 16) r = 34;
      else if (i <= 39) r = 18;
      else r = i === 44 || i === 45 ? 24 : 38;
    } else if (skin === 'b') {
      // Pilar: capitel, fuste con anillos y base ancha.
      if (i <= 2) r = 80;
      else if (i <= 7) r = 68;
      else if (i <= 37) r = (i === 14 || i === 15 || i === 24 || i === 25 || i === 34 || i === 35) ? 60 : 50;
      else if (i <= 39) r = 70;
      else r = 84;
    } else {
      // Pedestal: copa, cintura estrecha y base ancha.
      if (i <= 11) r = 82 - i * 2.5;
      else if (i <= 37) r = 26 + 34 * ((i - 24) / 13) ** 2;
      else r = 80;
    }
    out.push(Math.round(r));
  }
  return out;
}

/** Calidad = 100 × (1 − Σ|r − ref| / Σ ref), mínimo 0. */
export function scoreLathe(prof: ArrayLike<number>, ref: number[]): number {
  let diff = 0, sum = 0;
  for (let i = 0; i < ref.length; i++) { diff += Math.abs(prof[i] - ref[i]); sum += ref[i]; }
  return clamp(100 * (1 - diff / sum), 0, 100);
}

/** Talla una fila con un punto del dedo; devuelve si quitó piedra. */
export function carveAt(prof: number[], p: Pt): boolean {
  const row = Math.floor((p.y - TOP) / ROW_H);
  if (row < 0 || row >= ROWS) return false;
  const r = Math.max(MIN_R, Math.abs(p.x - AXIS));
  if (r < prof[row]) { prof[row] = r; return true; }
  return false;
}

// Tonos de piedra para el sombreado cilíndrico (luz desde la izquierda).
const TONES = Array.from({ length: 9 }, (_, i) => shade(PAL.stone, 0.35 - i * 0.09));

/** Dibuja la pieza de perfil: bandas por fila con sombreado y vetas que giran. */
function drawSolid(ctx: CanvasRenderingContext2D, prof: ArrayLike<number>, axis: number, top: number, rowH: number, k: number, phase: number) {
  for (let i = 0; i < prof.length; i++) {
    const r = prof[i] * k;
    const y = top + i * rowH;
    const step = Math.max(2, Math.round(3 * k));
    for (let u = -r; u < r; u += step) {
      const n = (u + step / 2) / r;
      const lam = Math.sqrt(Math.max(0, 1 - n * n)) * 0.7 - n * 0.35;
      const idx = clamp(Math.round((1 - (lam + 0.35) / 1.05) * 8), 0, 8);
      rect(ctx, axis + u, y, Math.min(step, r - u), rowH, TONES[idx]);
    }
    // vetas
    for (let v = 0; v < 2; v++) {
      const th = phase + hash2(i >> 2, v) * Math.PI * 2;
      if (Math.cos(th) > 0.15) rect(ctx, axis + r * Math.sin(th) - 1, y, 2, rowH, shade(PAL.stoneDark, -0.1));
    }
    rect(ctx, axis - r - 1, y, 1, rowH, PAL.outline);
    rect(ctx, axis + r, y, 1, rowH, PAL.outline);
  }
  rect(ctx, axis - prof[0] * k, top - 1, prof[0] * k * 2, 1, PAL.outline);
  const last = prof[prof.length - 1] * k;
  rect(ctx, axis - last, top + prof.length * rowH, last * 2, 1, PAL.outline);
}

function drawTop(ctx: CanvasRenderingContext2D, prof: ArrayLike<number>, cx: number, cy: number, k: number) {
  const radii = Array.from(new Set(Array.from(prof, (r) => Math.round(r * k)))).sort((a, b) => b - a);
  disc(ctx, cx, cy, radii[0] + 1, PAL.outline);
  radii.forEach((r, i) => {
    disc(ctx, cx, cy, r, TONES[i % 2 ? 2 : 4]);
    if (i) { ctx.strokeStyle = PAL.stoneDark; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); }
  });
  rect(ctx, cx - 2, cy - 2, 4, 4, PAL.outline);
}

function outline(ctx: CanvasRenderingContext2D, prof: ArrayLike<number>, axis: number, top: number, rowH: number, k: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i < prof.length; i++) {
      const x = axis + side * prof[i] * k;
      ctx.lineTo(x, top + i * rowH);
      ctx.lineTo(x, top + (i + 1) * rowH);
    }
    ctx.stroke();
  }
}

export const create: GameFactory = (env) => {
  const skin = SKINS[env.skin] ?? SKINS.a;
  const ref = referenceProfile(env.skin);
  let prof: number[] = new Array(ROWS).fill(R0);
  const history: number[][] = [];
  let before: number[] | null = null;
  let changed = false;
  let passes = 0;
  let topView = false;
  let ghost = false;
  let phase = 0;
  let chisel: Pt | null = null;
  let lastHint = '';
  let overlay: null | ((ctx: CanvasRenderingContext2D) => void) = null;
  let hideLathe = false;

  const root = h('div', 'mg-root mg07');
  const b = board(BW, BH);
  root.append(b.canvas);
  const row = h('div', 'mg-row mg-center');
  const undoBtn = btn('Deshacer', () => {
    const prev = history.pop();
    if (!prev) return;
    prof = prev;
    env.sfx('UI_SELECT');
    render();
  }, env, 'mg-btn');
  const viewBtn = btn('Girar vista', () => {
    topView = !topView;
    viewBtn.textContent = topView ? 'Vista de lado' : 'Girar vista';
    viewBtn.classList.toggle('on', topView);
    env.sfx('UI_SELECT');
    render();
  }, env, 'mg-btn');
  row.append(undoBtn, viewBtn);
  root.append(row);

  const input = strokeInput(b, env, {
    begin: () => {
      ghost = false;
      if (overlay) return false;
      if (topView) { env.hint('Vuelve a la vista de lado para seguir tallando.'); return false; }
      before = prof.slice();
      changed = false;
      return true;
    },
    point: (p) => {
      if (carveAt(prof, p)) changed = true;
      chisel = p;
      if (env.reducedMotion) render();
    },
    end: () => {
      chisel = null;
      if (changed && before) { history.push(before); passes++; env.sfx('PIECE_PLACE'); }
      before = null;
      maybeHint();
      render();
    },
  });

  function maybeHint() {
    if (passes < 3 || passes % 3 !== 0) return;
    const q = scoreLathe(prof, ref);
    if (q >= 75) return;
    const zone = (i: number) => (i < 16 ? 'arriba' : i < 32 ? 'en el centro' : 'abajo');
    let over = -1, overD = 0, extra = -1, extraD = 0;
    for (let i = 0; i < ROWS; i++) {
      const d = prof[i] - ref[i];
      if (-d > overD) { overD = -d; over = i; }
      if (d > extraD) { extraD = d; extra = i; }
    }
    const text = overD > 10
      ? `Has tallado de más ${zone(over)}. «Deshacer» recupera la última pasada.`
      : extra >= 0 ? `Aún sobra piedra ${zone(extra)}: compara con la muestra de la derecha.` : '';
    if (text && text !== lastHint) { lastHint = text; env.sfx('UI_HINT'); env.hint(text); }
  }

  function render() {
    const ctx = b.ctx;
    b.clear();
    // taller
    rect(ctx, 0, 0, BW, BH, '#2A2240');
    for (let y = 0; y < BH; y += 20) rect(ctx, 0, y, BW, 1, '#30284A');
    rect(ctx, 0, 360, BW, 40, PAL.woodDark);
    rect(ctx, 0, 360, BW, 3, PAL.wood);
    if (!hideLathe) {
      // bastidor del torno
      rect(ctx, AXIS - 24, 16, 48, 22, '#55506A');
      rect(ctx, AXIS - 24, 16, 48, 3, '#7A748F');
      rect(ctx, AXIS - 24, TOP + ROWS * ROW_H + 2, 48, 22, '#55506A');
      rect(ctx, AXIS - 3, TOP + ROWS * ROW_H + 24, 6, 34, '#3E3A52');
    }
    if (topView) {
      drawTop(ctx, prof, AXIS, 190, 1);
      drawTop(ctx, ref, M_AXIS, 190, M_SCALE);
    } else {
      if (!hideLathe) drawSolid(ctx, prof, AXIS, TOP, ROW_H, 1, phase);
      // modelo en fantasma
      ctx.globalAlpha = 0.45;
      drawSolid(ctx, ref, M_AXIS, M_TOP, M_ROW, M_SCALE, 0);
      ctx.globalAlpha = 1;
      outline(ctx, ref, M_AXIS, M_TOP, M_ROW, M_SCALE, PAL.lilac);
    }
    ctx.fillStyle = PAL.secondary;
    ctx.font = '600 15px "Noto Sans", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Muestra: ${skin.model}`, M_AXIS, 96);
    if (ghost && !topView) outline(ctx, ref, AXIS, TOP, ROW_H, 1, PAL.cyan);
    if (chisel && !topView) {
      poly(ctx, [[chisel.x, chisel.y], [chisel.x + 10, chisel.y - 4], [chisel.x + 30, chisel.y - 4], [chisel.x + 30, chisel.y + 4], [chisel.x + 10, chisel.y + 4]], '#C9C6D8');
      rect(ctx, chisel.x + 30, chisel.y - 5, 22, 10, PAL.wood);
    }
    overlay?.(ctx);
  }

  let raf = 0;
  let last = 0;
  function loop(now: number) {
    if (last) phase += (now - last) / 400;
    last = now;
    render();
    raf = requestAnimationFrame(loop);
  }
  function startLoop() { if (!raf && !env.reducedMotion) { last = 0; raf = requestAnimationFrame(loop); } else render(); }
  function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  let removeHand: (() => void) | null = null;
  render();

  return {
    el: root,
    onShow() {
      startLoop();
      if (!removeHand && !passes) removeHand = demoHand(root, 10 + AXIS + R0 - 10, 10 + TOP + 20 * ROW_H, env);
    },
    onHide() { input.flush(); stopLoop(); },
    showExample() { ghost = true; if (topView) viewBtn.click(); env.sfx('UI_HINT'); render(); },
    resetPiece() {
      input.flush();
      prof = new Array(ROWS).fill(R0);
      history.length = 0; passes = 0; ghost = false; lastHint = '';
      if (topView) { topView = false; viewBtn.textContent = 'Girar vista'; viewBtn.classList.remove('on'); }
      render();
    },
    quality: () => scoreLathe(prof, ref),
    isComplete: () => history.length > 0 && scoreLathe(prof, ref) >= 40,
    async celebrate(signal) {
      input.flush();
      ghost = false;
      if (topView) { topView = false; viewBtn.textContent = 'Girar vista'; viewBtn.classList.remove('on'); }
      env.sfx('PUZZLE_COMPLETE');
      hideLathe = true;
      const piece = prof.slice();
      let tt = 0;
      overlay = (ctx) => celebrateFrame(ctx, env, piece, tt, phase);
      await animate(3200, (t) => { tt = t; render(); }, env, signal);
      tt = 1;
      render();
      overlay = null;
      hideLathe = false;
      render();
    },
    destroy() { stopLoop(); removeHand?.(); root.remove(); },
  };
};

/** Momento «mira lo que he hecho»: la pieza se coloca en su sitio y funciona. */
function celebrateFrame(ctx: CanvasRenderingContext2D, env: GameEnv, piece: number[], t: number, phase: number) {
  const ease = (x: number) => 1 - (1 - clamp(x, 0, 1)) ** 3;
  rect(ctx, 0, 0, BW, 360, '#2A2240');
  if (env.skin === 'a') {
    // Cerradura en una puerta; la llave entra tumbada y gira.
    rect(ctx, 300, 60, 160, 290, PAL.woodDark);
    for (let x = 304; x < 456; x += 24) rect(ctx, x, 60, 2, 290, PAL.wood);
    rect(ctx, 330, 170, 60, 70, '#B8B0CC');
    disc(ctx, 360, 196, 8, PAL.outline);
    rect(ctx, 357, 196, 6, 22, PAL.outline);
    const m = ease(t / 0.55);
    const turn = clamp((t - 0.6) / 0.3, 0, 1);
    const k = 0.5;
    const len = piece.length * ROW_H * k;
    const cx = 40 + m * (360 - 40 - len / 2 + 30);
    ctx.save();
    ctx.translate(cx, 206);
    ctx.rotate(-Math.PI / 2);
    ctx.scale(Math.max(0.15, Math.cos(turn * Math.PI / 2)), 1);
    drawSolid(ctx, piece, 0, -len / 2, ROW_H * k, k, phase);
    ctx.restore();
    if (t > 0.92) { ctx.globalAlpha = 0.5; disc(ctx, 360, 206, 30, PAL.gold); ctx.globalAlpha = 1; drawHero(ctx, env.hero, 180, 300, 2, 'cheer'); }
  } else if (env.skin === 'b') {
    // El pilar sostiene el puente y el héroe cruza.
    rect(ctx, 0, 330, BW, 30, PAL.water);
    const k = 0.75;
    const top = 330 - piece.length * ROW_H * k;
    drawSolid(ctx, piece, 236, top, ROW_H * k, k, 0);
    const plankY = -20 + ease(t / 0.4) * (top - 12 + 20);
    rect(ctx, 20, plankY, 432, 12, PAL.wood);
    rect(ctx, 20, plankY, 432, 3, shade(PAL.wood, 0.3));
    if (t > 0.45) {
      const x = 20 + ((t - 0.45) / 0.55) * 400;
      drawHero(ctx, env.hero, x, plankY - 44, 2, t > 0.95 ? 'cheer' : 'idle');
    }
  } else {
    // El pedestal recibe las cinco gemas.
    const k = 0.75;
    const top = 350 - piece.length * ROW_H * k;
    drawSolid(ctx, piece, 236, top, ROW_H * k, k, 0);
    const gems: GemId[] = ['amber', 'emerald', 'turquoise', 'ruby', 'sapphire'];
    gems.forEach((g, i) => {
      const land = clamp((t - i * 0.12) / 0.35, 0, 1);
      const x = 236 + (i - 2) * 26;
      const y = -20 + ease(land) * (top - 14 + 20);
      drawGem(ctx, g, x, y, 11);
    });
    if (t > 0.9) { ctx.globalAlpha = 0.3; disc(ctx, 236, top - 14, 80, PAL.cyan); ctx.globalAlpha = 1; }
  }
}
