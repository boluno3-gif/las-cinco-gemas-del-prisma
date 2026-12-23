// MG05 «La pasarela de luz» · Ilusionista (C05) · plantilla T03 «Pintar».
// El jugador pinta una silueta punteada con botes con nombre y, cuando ya
// cubre buena parte, toca la fuente de luz y pinta el brillo en el borde
// iluminado. La calidad se calcula solo sobre la rejilla de celdas pintadas.
import type { GameFactory, GameEnv } from './types';
import type { Pt } from './common';
import { h, btn, board, strokeInput, animate, demoHand, clamp } from './common';
import { PAL, rect, disc, poly, makeCanvas, shade, hash2 } from '../art/pixel';
import { drawHero } from '../art/sprites';

const BW = 472, BH = 350, CELL = 4;
const GW = Math.ceil(BW / CELL), GH = Math.ceil(BH / CELL);
const BRUSH = 12;
const BAND = 18;

export interface Pot { name: string; color: string; ok: boolean }
export interface Skin {
  title: string;
  order: string;                          // encargo visible
  pots: Pot[];
  lightPot: number;                       // índice del bote claro (brillo)
  light: { x: number; y: number; r: number; name: string };
  toLight: { x: number; y: number };      // vector unitario hacia la luz
  inside(x: number, y: number): boolean;
  hintLight: string;
}

export const SKINS: Record<GameEnv["skin"], Skin> = {
  a: {
    title: 'Pasarela',
    order: 'Encargo: que se vea sobre el agua',
    pots: [
      { name: 'Azul río', color: '#3D7BD9', ok: false },
      { name: 'Naranja teja', color: '#D9733A', ok: true },
      { name: 'Crema claro', color: '#F4E6C4', ok: true },
    ],
    lightPot: 2,
    light: { x: 44, y: 44, r: 26, name: 'Sol' },
    toLight: norm(-1, -0.6),
    inside: (x, y) => {
      if (y > 310) return false;
      const o = ((x - 236) / 200) ** 2 + ((y - 310) / 220) ** 2;
      const i = ((x - 236) / 150) ** 2 + ((y - 310) / 175) ** 2;
      return o <= 1 && i > 1;
    },
    hintLight: 'Toca el sol: ¿de qué lado llega la luz?',
  },
  b: {
    title: 'Estandarte',
    order: 'Encargo: el color del escudo del rey',
    pots: [
      { name: 'Violeta real', color: '#7A3FB8', ok: true },
      { name: 'Verde musgo', color: '#5E8A3A', ok: false },
      { name: 'Crema claro', color: '#F4E6C4', ok: false },
    ],
    lightPot: 2,
    light: { x: 426, y: 104, r: 30, name: 'Ventana' },
    toLight: { x: 1, y: 0 },
    inside: (x, y) => {
      if (x < 150 || x > 322 || y < 40 || y > 280) return false;
      if (y > 236 && Math.abs(x - 236) < (y - 236) * 1.2) return false; // cola de golondrina
      return true;
    },
    hintLight: 'Toca la ventana: ¿de qué lado llega la luz?',
  },
  final: {
    title: 'Prisma',
    order: 'Encargo: que destaque en la noche',
    pots: [
      { name: 'Azul noche', color: '#283C7A', ok: false },
      { name: 'Cian claro', color: '#9FF0F0', ok: true },
      { name: 'Crema claro', color: '#F4E6C4', ok: true },
    ],
    lightPot: 2,
    light: { x: 236, y: 26, r: 20, name: 'Luz de arriba' },
    toLight: { x: 0, y: -1 },
    inside: (x, y) => {
      // Rombo: arriba (236,60), derecha (346,170), abajo (236,330), izquierda (126,170)
      if (y < 60 || y > 330) return false;
      const half = y <= 170 ? ((y - 60) / 110) * 110 : ((330 - y) / 160) * 110;
      return Math.abs(x - 236) <= half;
    },
    hintLight: 'Toca la luz de arriba: ¿de qué lado llega?',
  },
};

function norm(x: number, y: number) { const d = Math.hypot(x, y); return { x: x / d, y: y / d }; }

/** Máscaras de silueta y de franja iluminada (celda dentro de la silueta a ≤18 u del borde hacia la luz). */
export function buildMasks(skin: Skin) {
  const mask = new Uint8Array(GW * GH);
  const band = new Uint8Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = i * CELL + CELL / 2, y = j * CELL + CELL / 2;
    if (!skin.inside(x, y)) continue;
    mask[j * GW + i] = 1;
    for (let d = 4; d <= BAND; d += 2) {
      if (!skin.inside(x + skin.toLight.x * d, y + skin.toLight.y * d)) { band[j * GW + i] = 1; break; }
    }
  }
  return { mask, band };
}

export interface PaintState {
  fill: Uint8Array;   // 0 vacío, 1..3 = bote
  shine: Uint8Array;  // 1 = brillo
}

/** Calidad pura sobre la rejilla (capítulo MG05). */
export function scorePaint(st: PaintState, mask: Uint8Array, band: Uint8Array, pots: Pot[]) {
  let S = 0, covered = 0, outside = 0, bandCells = 0, shineTotal = 0, shineIn = 0;
  const votes = [0, 0, 0, 0];
  for (let k = 0; k < mask.length; k++) {
    const painted = st.fill[k] > 0 || st.shine[k] > 0;
    if (mask[k]) {
      S++;
      if (painted) covered++;
      if (st.fill[k]) votes[st.fill[k]]++;
    } else if (painted) outside++;
    if (band[k]) bandCells++;
    if (st.shine[k]) { shineTotal++; if (band[k]) shineIn++; }
  }
  const coverage = S ? covered / S : 0;
  const clean = clamp(1 - outside / (0.15 * S), 0, 1);
  let best = 0;
  for (let c = 1; c <= 3; c++) if (votes[c] > votes[best]) best = c;
  const colorOk = best > 0 && pots[best - 1].ok;
  const shine = shineTotal ? (shineIn / shineTotal) * Math.min(1, shineIn / (0.5 * bandCells)) : 0;
  const q = 40 * coverage + 20 * (covered ? clean : 0) + (colorOk ? 20 : 0) + 20 * shine;
  return { quality: clamp(q, 0, 100), coverage, clean, colorOk, shine, shineTotal, outside };
}

let cssDone = false;
function injectCss() {
  if (cssDone) return;
  cssDone = true;
  const s = document.createElement('style');
  s.textContent = `
.mg05-sw { width: 30px; height: 18px; border: 2px solid #211533; border-radius: 4px; display: block; }
.mg05-tray .mg-piece { min-width: 84px; font-size: 14px; line-height: 16px; }
.mg05-order { text-align: center; color: var(--text-light); }
`;
  document.head.appendChild(s);
}

export const create: GameFactory = (env) => {
  injectCss();
  const skin = SKINS[env.skin] ?? SKINS.a;
  const { mask, band } = buildMasks(skin);
  const st: PaintState = { fill: new Uint8Array(GW * GH), shine: new Uint8Array(GW * GH) };
  let tool: number = 1;           // 1..3 bote, 0 borrar
  let lightShown = false;
  let shineMode = false;
  let ghost = false;
  let warnedOutside = false;
  let celebrating: null | ((ctx: CanvasRenderingContext2D) => void) = null;
  let wave = 0;

  const root = h('div', 'mg-root mg05');
  const note = h('div', 'mg-note mg05-order', skin.order);
  const b = board(BW, BH);
  root.append(note, b.canvas);

  // ── Fondo fijo ──
  const bg = makeCanvas(BW * 2, BH * 2);
  const bctx = bg.getContext('2d')!;
  bctx.imageSmoothingEnabled = false;
  bctx.setTransform(2, 0, 0, 2, 0, 0);
  drawBackground(bctx, env.skin);
  // contorno punteado
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const k = j * GW + i;
    if (!mask[k]) continue;
    const edge = i === 0 || j === 0 || i === GW - 1 || j === GH - 1 || !mask[k - 1] || !mask[k + 1] || !mask[k - GW] || !mask[k + GW];
    if (edge && (i + j) % 3 === 0) { rect(bctx, i * CELL, j * CELL, 3, 3, PAL.outline); rect(bctx, i * CELL, j * CELL, 2, 2, PAL.light); }
  }

  // ── Bandeja de botes ──
  const tray = h('div', 'mg-tray mg05-tray');
  const potBtns = skin.pots.map((p, idx) => {
    const bt = btn(p.name, () => selectTool(idx + 1), env, 'mg-piece', `Bote ${p.name}`);
    bt.textContent = '';
    const sw = h('span', 'mg05-sw');
    sw.style.background = p.color;
    bt.append(sw, h('span', '', p.name));
    return bt;
  });
  const eraser = btn('Borrar', () => selectTool(0), env, 'mg-piece', 'Borrar pintura');
  const lightBtn = btn('Brillo', () => toggleShine(), env, 'mg-piece', `Brillo desde ${skin.light.name}`);
  lightBtn.style.display = 'none';
  tray.append(...potBtns, eraser, lightBtn);
  root.append(tray);

  function refreshTray() {
    potBtns.forEach((bt, i) => bt.classList.toggle('selected', !shineMode && tool === i + 1));
    eraser.classList.toggle('selected', !shineMode && tool === 0);
    lightBtn.classList.toggle('selected', shineMode);
    lightBtn.style.display = lightShown ? '' : 'none';
  }
  function selectTool(t: number) { tool = t; shineMode = false; env.sfx('UI_SELECT'); refreshTray(); }
  function toggleShine() {
    if (!lightShown) return;
    shineMode = !shineMode;
    env.sfx('UI_SELECT');
    if (shineMode) env.hint(`Pinta el brillo con ${skin.pots[skin.lightPot].name} en el borde que mira a la luz.`);
    refreshTray();
    req();
  }

  // ── Pintura ──
  function paintAt(p: Pt) {
    const i0 = Math.floor((p.x - BRUSH) / CELL), i1 = Math.floor((p.x + BRUSH) / CELL);
    const j0 = Math.floor((p.y - BRUSH) / CELL), j1 = Math.floor((p.y + BRUSH) / CELL);
    for (let j = Math.max(0, j0); j <= Math.min(GH - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(GW - 1, i1); i++) {
      const cx = i * CELL + CELL / 2, cy = j * CELL + CELL / 2;
      if ((cx - p.x) ** 2 + (cy - p.y) ** 2 > BRUSH * BRUSH) continue;
      const k = j * GW + i;
      if (shineMode) st.shine[k] = 1;
      else if (tool === 0) { st.fill[k] = 0; st.shine[k] = 0; }
      else st.fill[k] = tool;
    }
  }

  const input = strokeInput(b, env, {
    begin: (p) => {
      if (celebrating) return false;
      ghost = false;
      if (lightShown && Math.hypot(p.x - skin.light.x, p.y - skin.light.y) <= skin.light.r + 12) { toggleShine(); return false; }
      return true;
    },
    point: (p) => { paintAt(p); req(); },
    end: () => {
      env.sfx('PIECE_PLACE');
      const s = scorePaint(st, mask, band, skin.pots);
      if (!lightShown && s.coverage >= 0.6) {
        lightShown = true;
        refreshTray();
        env.sfx('UI_HINT');
        env.hint(skin.hintLight);
      } else if (!warnedOutside && s.outside > 0.1 * mask.reduce((a, v) => a + v, 0)) {
        warnedOutside = true;
        env.hint('Intenta pintar dentro de la línea de puntos. «Borrar» limpia lo que sobra.');
      }
      req();
    },
  });

  // ── Dibujo ──
  let raf = 0;
  function req() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(); }); }
  function render() {
    const ctx = b.ctx;
    b.clear();
    ctx.drawImage(bg, 0, 0, BW, BH);
    const light = skin.pots[skin.lightPot].color;
    for (let j = 0; j < GH; j++) {
      const off = wave ? Math.round(Math.sin(j / 5 + wave * 12) * 4 * wave * (j / GH)) : 0;
      for (let i = 0; i < GW; i++) {
        const k = j * GW + i;
        const f = st.fill[k];
        if (st.shine[k]) {
          rect(ctx, i * CELL + off, j * CELL, CELL, CELL, light);
          if (hash2(i, j) > 0.86) rect(ctx, i * CELL + 1 + off, j * CELL + 1, 2, 2, PAL.white);
        } else if (f) {
          const c = skin.pots[f - 1].color;
          rect(ctx, i * CELL + off, j * CELL, CELL, CELL, hash2(i, j) > 0.9 ? shade(c, -0.12) : c);
        }
      }
    }
    if (ghost) drawGhost(ctx);
    if (lightShown) drawLight(ctx, shineMode);
    if (celebrating) celebrating(ctx);
  }

  function drawGhost(ctx: CanvasRenderingContext2D) {
    const good = skin.pots.findIndex((p, i) => p.ok && i !== skin.lightPot);
    const col = skin.pots[good >= 0 ? good : 0].color;
    ctx.globalAlpha = 0.5;
    for (let k = 0; k < mask.length; k++) if (mask[k]) {
      const i = k % GW, j = (k - i) / GW;
      rect(ctx, i * CELL, j * CELL, CELL, CELL, band[k] ? skin.pots[skin.lightPot].color : col);
    }
    ctx.globalAlpha = 1;
    if (!lightShown) drawLight(ctx, false, 0.6);
  }

  function drawLight(ctx: CanvasRenderingContext2D, on: boolean, alpha = 1) {
    const { x, y, r } = skin.light;
    ctx.globalAlpha = alpha;
    if (on) { ctx.globalAlpha = 0.35 * alpha; disc(ctx, x, y, r + 10, PAL.amber); ctx.globalAlpha = alpha; }
    if (env.skin === 'b') {
      rect(ctx, x - r, y - r, r * 2, r * 2, PAL.stoneDark);
      rect(ctx, x - r + 4, y - r + 4, r * 2 - 8, r * 2 - 8, PAL.amber);
      rect(ctx, x - 1, y - r + 4, 2, r * 2 - 8, PAL.stoneDark);
      rect(ctx, x - r + 4, y - 1, r * 2 - 8, 2, PAL.stoneDark);
    } else {
      disc(ctx, x, y, r, env.skin === 'final' ? '#FFF3C4' : PAL.gold);
      disc(ctx, x - r / 4, y - r / 4, r / 2, '#FFF3C4');
      for (let a = 0; a < 8; a++) {
        const ang = (a * Math.PI) / 4;
        rect(ctx, x + Math.cos(ang) * (r + 6) - 2, y + Math.sin(ang) * (r + 6) - 2, 4, 4, PAL.gold);
      }
    }
    ctx.globalAlpha = 1;
  }

  let removeHand: (() => void) | null = null;
  refreshTray();
  render();

  return {
    el: root,
    onShow() {
      req();
      if (!removeHand && !st.fill.some((v) => v > 0)) {
        const k = mask.findIndex((v) => v > 0);
        const i = k % GW, j = (k - i) / GW;
        removeHand = demoHand(root, 10 + i * CELL, 42 + j * CELL + 10, env);
      }
    },
    onHide() { input.flush(); },
    showExample() { ghost = true; env.sfx('UI_HINT'); req(); },
    resetPiece() {
      input.flush();
      st.fill.fill(0); st.shine.fill(0);
      tool = 1; lightShown = false; shineMode = false; ghost = false; warnedOutside = false;
      refreshTray();
      req();
    },
    quality: () => scorePaint(st, mask, band, skin.pots).quality,
    isComplete() { const s = scorePaint(st, mask, band, skin.pots); return s.coverage >= 0.8 && s.shineTotal > 0; },
    async celebrate(signal) {
      input.flush();
      ghost = false;
      env.sfx('PUZZLE_COMPLETE');
      let tt = 0;
      celebrating = (ctx) => {
        // Resplandor del trabajo pintado
        ctx.globalAlpha = 0.25 * Math.sin(Math.min(1, tt * 2) * Math.PI);
        rect(ctx, 0, 0, BW, BH, '#FFF3C4');
        ctx.globalAlpha = 1;
        if (env.skin === 'a') {
          const x = 30 + tt * 400;
          const top = Math.abs(x - 236) < 200 ? 310 - 220 * Math.sqrt(1 - ((x - 236) / 200) ** 2) : 290;
          drawHero(ctx, env.hero, x - 16, top - 44, 2, tt > 0.9 ? 'cheer' : 'idle');
        } else if (env.skin === 'final') {
          for (let s = 0; s < 6; s++) {
            const a = tt * 6 + s;
            rect(ctx, 236 + Math.cos(a) * 140 - 2, 190 + Math.sin(a) * 140 - 2, 4, 4, PAL.white);
          }
        }
      };
      await animate(3000, (t) => { tt = t; wave = env.skin === 'b' ? Math.sin(t * Math.PI) : 0; render(); }, env, signal);
      wave = 0;
      if (signal.skipped || env.reducedMotion) { tt = 1; render(); }
      celebrating = null;
    },
    destroy() { if (raf) cancelAnimationFrame(raf); removeHand?.(); root.remove(); },
  };
};

function drawBackground(ctx: CanvasRenderingContext2D, skin: GameEnv['skin']) {
  if (skin === 'a') {
    for (let y = 0; y < 290; y += 10) rect(ctx, 0, y, BW, 10, shade('#7FB6F2', -y / 700));
    rect(ctx, 0, 290, BW, 60, PAL.water);
    for (let i = 0; i < 40; i++) rect(ctx, (hash2(i, 3) * BW) | 0, 296 + ((hash2(i, 7) * 50) | 0), 12, 2, PAL.waterLight);
    poly(ctx, [[0, 250], [40, 262], [48, 350], [0, 350]], PAL.grass);
    poly(ctx, [[BW, 250], [BW - 40, 262], [BW - 48, 350], [BW, 350]], PAL.grass);
    rect(ctx, 0, 250, 40, 4, PAL.grassLight);
    rect(ctx, BW - 40, 250, 40, 4, PAL.grassLight);
  } else if (skin === 'b') {
    rect(ctx, 0, 0, BW, BH, '#4A4560');
    for (let y = 0; y < BH; y += 16) for (let x = (y / 16) % 2 ? -16 : 0; x < BW; x += 32) {
      rect(ctx, x + 1, y + 1, 30, 14, (hash2(x, y) > 0.5 ? '#57516E' : '#514B67'));
    }
    // luz de la ventana sobre el muro
    ctx.globalAlpha = 0.18;
    poly(ctx, [[396, 74], [456, 74], [340, 330], [200, 330]], PAL.amber);
    ctx.globalAlpha = 1;
    rect(ctx, 128, 20, 8, 330, PAL.woodDark);
    rect(ctx, 128, 30, 210, 8, PAL.wood);
    disc(ctx, 132, 18, 6, PAL.gold);
  } else {
    for (let y = 0; y < BH; y += 10) rect(ctx, 0, y, BW, 10, shade('#0D1028', y / 900));
    for (let i = 0; i < 60; i++) rect(ctx, (hash2(i, 1) * BW) | 0, (hash2(i, 2) * BH) | 0, 2, 2, hash2(i, 5) > 0.7 ? PAL.light : PAL.lilac);
    poly(ctx, [[150, BH], [200, 336], [272, 336], [322, BH]], PAL.stoneDark);
  }
}
