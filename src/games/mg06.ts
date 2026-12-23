// MG06 «La viñeta del guardián» · Samurái (C06) · plantilla T03 «Trazar».
// El jugador entinta ojos y boca sobre guías punteadas y después coloca el
// símbolo que encaja con la emoción. Calidad pura sobre trazos y símbolo.
import type { GameFactory, GameEnv } from './types';
import type { Pt } from './common';
import { h, btn, board, strokeInput, animate, demoHand, clamp, quad, resample, distToPolyline } from './common';
import { PAL, rect, disc, poly, shade, hash2 } from '../art/pixel';

const BW = 472, BH = 360;
const PANEL = { x: 30, y: 10, w: 412, h: 340 };

export type SymbolId = 'gota' | 'brillos' | 'venita' | 'determinacion';
const SYMBOL_NAME: Record<SymbolId, string> = {
  gota: 'Gota de sudor', brillos: 'Brillos', venita: 'Venita de enfado', determinacion: 'Líneas de determinación',
};

export interface Skin {
  who: string; gesture: string; guides: Pt[][]; guideNames: string[];
  symbols: SymbolId[]; correct: SymbolId; symbolSpot: Pt;
}

export const MG06_SKINS: Record<GameEnv['skin'], Skin> = {
  a: {
    who: 'guardian', gesture: 'gesto amable',
    guides: [
      quad({ x: 176, y: 168 }, { x: 196, y: 146 }, { x: 216, y: 168 }),
      quad({ x: 256, y: 168 }, { x: 276, y: 146 }, { x: 296, y: 168 }),
      quad({ x: 196, y: 226 }, { x: 236, y: 262 }, { x: 276, y: 226 }),
    ],
    guideNames: ['el ojo de la izquierda', 'el ojo de la derecha', 'la boca'],
    symbols: ['gota', 'brillos', 'venita'], correct: 'brillos', symbolSpot: { x: 350, y: 90 },
  },
  b: {
    who: 'rey', gesture: 'gesto valiente',
    guides: [
      quad({ x: 174, y: 158 }, { x: 196, y: 162 }, { x: 216, y: 174 }),
      quad({ x: 256, y: 174 }, { x: 276, y: 162 }, { x: 298, y: 158 }),
      quad({ x: 204, y: 236 }, { x: 236, y: 228 }, { x: 268, y: 236 }),
    ],
    guideNames: ['el ojo de la izquierda', 'el ojo de la derecha', 'la boca'],
    symbols: ['gota', 'determinacion', 'venita'], correct: 'determinacion', symbolSpot: { x: 110, y: 120 },
  },
  final: {
    who: 'grisvald', gesture: 'gesto alegre',
    guides: [
      quad({ x: 174, y: 172 }, { x: 196, y: 148 }, { x: 218, y: 172 }),
      quad({ x: 254, y: 172 }, { x: 276, y: 148 }, { x: 298, y: 172 }),
      quad({ x: 190, y: 218 }, { x: 236, y: 272 }, { x: 282, y: 218 }),
    ],
    guideNames: ['el ojo de la izquierda', 'el ojo de la derecha', 'la boca'],
    symbols: ['gota', 'brillos', 'venita'], correct: 'brillos', symbolSpot: { x: 350, y: 110 },
  },
};

export interface InkState { strokes: Pt[][]; symbol: { id: SymbolId; at: Pt } | null }

/** Fracción de muestras de cada guía (cada ~4 u) con algún punto de trazo a ≤12 u. */
export function guideCoverage(strokes: Pt[][], guides: Pt[][]): number[] {
  const pts = strokes.flat();
  return guides.map((g) => {
    const samples = resample(g, 4);
    let hit = 0;
    for (const s of samples) if (pts.some((p) => (p.x - s.x) ** 2 + (p.y - s.y) ** 2 <= 144)) hit++;
    return samples.length ? hit / samples.length : 0;
  });
}

/** Calidad pura: 60 × (0,7 exactitud + 0,3 recorrido) + 40 por el símbolo correcto colocado. */
export function scoreInk(st: InkState, skin: Skin) {
  const pts = st.strokes.flat();
  let exact = 0;
  if (pts.length) {
    let sum = 0;
    for (const p of pts) sum += Math.min(...skin.guides.map((g) => distToPolyline(p, g)));
    exact = clamp(1 - sum / pts.length / 24, 0, 1);
  }
  const perGuide = guideCoverage(st.strokes, skin.guides);
  const samples = skin.guides.map((g) => resample(g, 4).length);
  const total = samples.reduce((a, b) => a + b, 0);
  const cover = perGuide.reduce((a, c, i) => a + c * samples[i], 0) / total;
  const symbolOk = !!st.symbol && st.symbol.id === skin.correct;
  const quality = clamp(60 * (0.7 * exact + 0.3 * cover) + (symbolOk ? 40 : 0), 0, 100);
  return { quality, exact, cover, perGuide, symbolOk };
}

let cssDone = false;
function injectCss() {
  if (cssDone) return;
  cssDone = true;
  const s = document.createElement('style');
  s.textContent = `
.mg06-tray { flex-wrap: nowrap; }
.mg06-tray .mg-piece { min-width: 88px; max-width: 112px; font-size: 13px; line-height: 15px; text-align: center; }
.mg06-tray .mg-btn { font-size: 15px; padding: 0 8px; max-width: 100px; white-space: normal; }
`;
  document.head.appendChild(s);
}

export const create: GameFactory = (env) => {
  injectCss();
  const skin = MG06_SKINS[env.skin] ?? MG06_SKINS.a;
  const st: InkState = { strokes: [], symbol: null };
  let selected: SymbolId | null = null;
  let ghost = false;
  let live: Pt[] | null = null;
  let anim = { bob: 0, lines: 0 };
  const hinted = new Set<string>();

  const root = h('div', 'mg-root mg06');
  const b = board(BW, BH);
  root.append(b.canvas);

  const tray = h('div', 'mg-tray mg06-tray');
  const undo = btn('Borrar trazo', () => {
    if (!st.strokes.length) return;
    st.strokes.pop();
    env.sfx('UI_SELECT');
    render();
  }, env, 'mg-btn');
  const symBtns = skin.symbols.map((id) => {
    const bt = btn(SYMBOL_NAME[id], () => {
      input.flush();
      selected = selected === id ? null : id;
      env.sfx('UI_SELECT');
      if (selected) env.hint('Ahora toca la viñeta donde quieras poner el símbolo.');
      refresh();
    }, env, 'mg-piece', `Símbolo: ${SYMBOL_NAME[id]}`);
    bt.textContent = '';
    const c = document.createElement('canvas');
    c.width = 64; c.height = 40;
    c.style.width = '48px'; c.style.height = '30px';
    const cx = c.getContext('2d')!;
    cx.setTransform(2, 0, 0, 2, 0, 0);
    drawSymbol(cx, id, 16, 12, 0.5);
    bt.append(c, h('span', '', SYMBOL_NAME[id]));
    return bt;
  });
  tray.append(undo, ...symBtns);
  root.append(tray);

  function refresh() { symBtns.forEach((bt, i) => bt.classList.toggle('selected', selected === skin.symbols[i])); }

  const inPanel = (p: Pt) => p.x >= PANEL.x && p.x <= PANEL.x + PANEL.w && p.y >= PANEL.y && p.y <= PANEL.y + PANEL.h;

  const input = strokeInput(b, env, {
    begin: (p) => {
      ghost = false;
      if (selected) {
        if (inPanel(p)) {
          st.symbol = { id: selected, at: { x: clamp(p.x, PANEL.x + 24, PANEL.x + PANEL.w - 24), y: clamp(p.y, PANEL.y + 24, PANEL.y + PANEL.h - 24) } };
          selected = null;
          env.sfx('PIECE_PLACE');
          refresh();
          render();
        }
        return false;
      }
      live = [];
      return true;
    },
    point: (_p, stroke) => { live = stroke; render(); },
    end: (stroke) => {
      live = null;
      if (stroke.length) st.strokes.push(stroke.slice());
      env.sfx('PIECE_PLACE');
      const s = scoreInk(st, skin);
      const missing = s.perGuide.findIndex((c) => c < 0.5);
      if (st.strokes.length >= 3 && missing >= 0 && !hinted.has('g' + missing)) {
        hinted.add('g' + missing);
        env.hint(`Repasa también ${skin.guideNames[missing]} siguiendo los puntos.`);
      } else if (missing < 0 && !st.symbol && !hinted.has('sym')) {
        hinted.add('sym');
        env.hint('Ahora elige un símbolo y ponlo en la viñeta.');
      }
      render();
    },
  });

  function render() {
    const ctx = b.ctx;
    b.clear();
    // viñeta
    rect(ctx, 0, 0, BW, BH, '#1E1838');
    rect(ctx, PANEL.x - 4, PANEL.y - 4, PANEL.w + 8, PANEL.h + 8, PAL.ink);
    rect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, '#FBF4E4');
    const lines = st.symbol ? 1 : anim.lines;
    if (lines) drawSpeedLines(ctx, anim.bob);
    ctx.save();
    ctx.translate(0, Math.round(anim.bob * -6));
    drawFace(ctx, skin.who);
    // guías
    for (const g of skin.guides) {
      for (const p of resample(g, 7)) rect(ctx, p.x - 1.5, p.y - 1.5, 3, 3, '#B9A9C9');
    }
    if (ghost) {
      ctx.globalAlpha = 0.55;
      for (const g of skin.guides) strokePath(ctx, g, PAL.cyan, 6);
      ctx.globalAlpha = 1;
    }
    for (const s of st.strokes) strokePath(ctx, s, PAL.ink, 6);
    if (live) strokePath(ctx, live, PAL.ink, 6);
    ctx.restore();
    if (st.symbol) drawSymbol(ctx, st.symbol.id, st.symbol.at.x, st.symbol.at.y, 1 + anim.bob * 0.15);
    if (ghost) { ctx.globalAlpha = 0.5; drawSymbol(ctx, skin.correct, skin.symbolSpot.x, skin.symbolSpot.y, 1); ctx.globalAlpha = 1; }
  }

  let removeHand: (() => void) | null = null;
  refresh();
  render();

  return {
    el: root,
    onShow() {
      render();
      if (!removeHand && !st.strokes.length) { const p = skin.guides[0][0]; removeHand = demoHand(root, 10 + p.x - 8, 10 + p.y - 4, env); }
    },
    onHide() { input.flush(); },
    showExample() { ghost = true; env.sfx('UI_HINT'); render(); },
    resetPiece() { input.flush(); st.strokes = []; st.symbol = null; selected = null; ghost = false; live = null; hinted.clear(); refresh(); render(); },
    quality: () => scoreInk(st, skin).quality,
    isComplete() { const s = scoreInk(st, skin); return !!st.symbol && s.perGuide.every((c) => c >= 0.5); },
    async celebrate(signal) {
      input.flush();
      ghost = false;
      env.sfx('PUZZLE_COMPLETE');
      await animate(2400, (t) => { anim = { bob: Math.abs(Math.sin(t * Math.PI * 3)) * (1 - t * 0.3), lines: 1 }; render(); }, env, signal);
      anim = { bob: 0, lines: 0 };
      render();
    },
    destroy() { removeHand?.(); root.remove(); },
  };
};

function strokePath(ctx: CanvasRenderingContext2D, pts: Pt[], color: string, w: number) {
  if (!pts.length) return;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (pts.length === 1) { ctx.beginPath(); ctx.arc(pts[0].x, pts[0].y, w / 2, 0, Math.PI * 2); ctx.fill(); return; }
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();
}

function drawSpeedLines(ctx: CanvasRenderingContext2D, phase: number) {
  const cx = 236, cy = 190;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + phase * 0.2;
    const r0 = 150 + hash2(i, 1) * 20, r1 = 230;
    ctx.strokeStyle = '#CFC3DC';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(clamp(cx + Math.cos(a) * r0, PANEL.x, PANEL.x + PANEL.w), clamp(cy + Math.sin(a) * r0, PANEL.y, PANEL.y + PANEL.h));
    ctx.lineTo(clamp(cx + Math.cos(a) * r1, PANEL.x, PANEL.x + PANEL.w), clamp(cy + Math.sin(a) * r1, PANEL.y, PANEL.y + PANEL.h));
    ctx.stroke();
  }
}

/** Rostro grande sin ojos ni boca. */
function drawFace(ctx: CanvasRenderingContext2D, who: string) {
  if (who === 'guardian') {
    rect(ctx, 136, 80, 200, 220, PAL.outline);
    rect(ctx, 140, 84, 192, 212, PAL.stone);
    rect(ctx, 140, 84, 192, 6, PAL.stoneLight);
    rect(ctx, 326, 84, 6, 212, PAL.stoneDark);
    rect(ctx, 140, 290, 192, 6, PAL.stoneDark);
    for (let i = 0; i < 14; i++) rect(ctx, 150 + hash2(i, 4) * 170, 100 + hash2(i, 9) * 180, 6, 3, PAL.stoneDark);
    rect(ctx, 140, 84, 80, 12, PAL.grass);
    rect(ctx, 236, 84, 50, 10, PAL.grass);
    disc(ctx, 180, 80, 5, '#F7A8D0');
    // mejillas de piedra rosadas
    ctx.globalAlpha = 0.35; disc(ctx, 168, 206, 12, PAL.coral); disc(ctx, 304, 206, 12, PAL.coral); ctx.globalAlpha = 1;
    return;
  }
  const skin = who === 'rey' ? '#F2C29B' : '#E9C2A0';
  disc(ctx, 236, 196, 104, PAL.outline);
  disc(ctx, 236, 196, 100, skin);
  disc(ctx, 140, 200, 14, skin); disc(ctx, 332, 200, 14, skin);
  ctx.globalAlpha = 0.3; disc(ctx, 168, 210, 12, PAL.coral); disc(ctx, 304, 210, 12, PAL.coral); ctx.globalAlpha = 1;
  if (who === 'rey') {
    // pelo, corona y barba corta
    rect(ctx, 138, 110, 196, 26, '#6B4A35');
    poly(ctx, [[150, 112], [170, 40], [200, 92], [236, 30], [272, 92], [302, 40], [322, 112]], PAL.gold);
    rect(ctx, 150, 100, 172, 14, shade(PAL.gold, -0.2));
    disc(ctx, 236, 70, 7, PAL.gemRuby);
    poly(ctx, [[150, 230], [180, 280], [236, 298], [292, 280], [322, 230], [300, 262], [236, 276], [172, 262]], '#6B4A35');
  } else {
    // Grisvald: sombrero puntiagudo y barba blanca
    poly(ctx, [[236, 14], [330, 118], [142, 118]], '#6B3FA0');
    rect(ctx, 126, 112, 220, 14, '#4A2A78');
    disc(ctx, 236, 22, 6, PAL.gold);
    poly(ctx, [[150, 236], [190, 290], [236, 340], [282, 290], [322, 236], [290, 280], [236, 296], [182, 280]], '#E8E4F0');
  }
}

function drawSymbol(ctx: CanvasRenderingContext2D, id: SymbolId, x: number, y: number, s: number) {
  const S = (v: number) => v * s;
  switch (id) {
    case 'gota':
      poly(ctx, [[x, y - S(22)], [x + S(12), y + S(4)], [x - S(12), y + S(4)]], '#7FC8F2');
      disc(ctx, x, y + S(6), S(12), '#7FC8F2');
      disc(ctx, x - S(4), y + S(2), S(4), PAL.white);
      break;
    case 'brillos':
      for (const [dx, dy, r] of [[0, 0, 18], [24, -18, 10], [-20, -22, 8]] as const) {
        poly(ctx, [[x + S(dx), y + S(dy - r)], [x + S(dx + r * 0.3), y + S(dy)], [x + S(dx), y + S(dy + r)], [x + S(dx - r * 0.3), y + S(dy)]], PAL.gold);
        poly(ctx, [[x + S(dx - r), y + S(dy)], [x + S(dx), y + S(dy - r * 0.3)], [x + S(dx + r), y + S(dy)], [x + S(dx), y + S(dy + r * 0.3)]], PAL.gold);
        rect(ctx, x + S(dx) - 1, y + S(dy) - 1, 3, 3, PAL.white);
      }
      break;
    case 'venita':
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        ctx.strokeStyle = PAL.gemRuby;
        ctx.lineWidth = Math.max(2, S(5));
        ctx.beginPath();
        ctx.moveTo(x + S(a * 4), y + S(b * 16));
        ctx.quadraticCurveTo(x + S(a * 4), y + S(b * 4), x + S(a * 16), y + S(b * 4));
        ctx.stroke();
      }
      break;
    case 'determinacion':
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = Math.max(2, S(5));
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(x + S(-18 + i * 14), y + S(-20 + i * 6));
        ctx.lineTo(x + S(-8 + i * 14), y + S(6 + i * 6));
        ctx.stroke();
      }
      break;
  }
}
