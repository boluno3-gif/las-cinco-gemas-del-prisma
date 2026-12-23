// Mundo continuo de Valcreo con desplazamiento lateral (S03/S04). Seis zonas
// encadenadas de izquierda a derecha; en cada una el héroe se topa con un
// obstáculo. Cada zona se pinta en su propio lienzo (con y sin restaurar) para
// poder aplicarle la Bruma por separado. Coordenadas en píxeles de arte; la
// vista mide 270×480 y se muestra a ×2.
import { PAL, rect, px, disc, poly, skyBands, shade, hash2, makeCanvas } from './pixel';
import { drawHeroHD, heroShadow, drawLumi, drawGrisvald, drawGuardian, drawVillager, drawPrism, drawGem, type HeroLook, type HeroPose } from './sprites';
import { island, waterfall, cloud, roundTree, pine, vine, lantern, hangingBanner, crystalPedestal, flagstones, flowerBush, miniCastle } from './decor';
import type { GemId } from '../content/story';

type Ctx = CanvasRenderingContext2D;

export const VIEW_W = 270;
export const VIEW_H = 480;
export const GY = 300;            // línea del suelo
export const REGION_W = 420;
export const REGIONS = 6;
export const WORLD_W = REGION_W * REGIONS;
export const HERO_SCALE = 2;
export const HERO_W = 28 * HERO_SCALE;
export const HERO_H = 42 * HERO_SCALE;

/** x (borde izquierdo del héroe, local a la zona) donde se detiene ante el obstáculo. */
const STOP_LOCAL = [224, 196, 222, 214, 226, 214];
/** Posición local de la gema de cada zona (la cima no tiene gema). */
const GEM_LOCAL: ([number, number] | null)[] = [[386, 236], [394, 270], [394, 248], [386, 196], [396, 252], null];

export function stopX(i: number) { return i * REGION_W + STOP_LOCAL[i]; }
export function startX(i: number) { return i === 0 ? 26 : stopX(i - 1); }
export function gemWorld(i: number): [number, number] | null { const g = GEM_LOCAL[i]; return g ? [i * REGION_W + g[0], g[1]] : null; }

// ───────────────────────────── Utilidades de paisaje ─────────────────────────────
function ridge(ctx: Ctx, w: number, base: number, amp: number, color: string, seed: number) {
  ctx.fillStyle = color;
  for (let x = 0; x < w; x++) {
    const h = Math.round(amp * (0.55 + 0.45 * Math.sin(x * 0.03 + seed) * Math.cos(x * 0.013 + seed * 2)) + amp * 0.25 * hash2(Math.floor(x / 5), seed));
    ctx.fillRect(x, base - h, 1, h + 260);
  }
}

function stars(ctx: Ctx, w: number, n: number, maxY: number, seed: number) {
  for (let i = 0; i < n; i++) px(ctx, Math.floor(hash2(i, seed) * w), Math.floor(hash2(seed, i) * maxY), i % 4 ? '#D4C7EE' : '#FFFFFF');
}

/** Suelo: borde de hierba, camino y estratos de tierra con piedras. */
function ground(ctx: Ctx, x0: number, w: number, style: 'grass' | 'moss' | 'stone' | 'floor') {
  const dirt = style === 'stone' || style === 'floor' ? ['#4C4078', '#3E3466', '#2E2650'] : ['#7A5038', '#5E3C2A', '#43291E'];
  rect(ctx, x0, GY, w, VIEW_H - GY, dirt[2]);
  rect(ctx, x0, GY, w, 30, dirt[0]);
  rect(ctx, x0, GY + 30, w, 40, dirt[1]);
  // piedras y raíces repartidas sin rejilla
  for (let k = 0; k < w * 0.12; k++) {
    const x = x0 + Math.floor(hash2(k, x0 + 1) * w), y = GY + 16 + Math.floor(hash2(x0 + 2, k) * (VIEW_H - GY - 20));
    const sw = 3 + Math.floor(hash2(k, 7) * 6), sh = 2 + Math.floor(hash2(7, k) * 3);
    rect(ctx, x, y, sw, sh, shade(y < GY + 70 ? dirt[1] : dirt[2], 0.22)); rect(ctx, x, y, sw, 1, shade(dirt[0], 0.3)); rect(ctx, x + 1, y + sh, sw - 1, 1, shade(dirt[2], -0.3));
  }
  for (let k = 0; k < w / 40; k++) { const x = x0 + Math.floor(hash2(k, 31) * w); for (let j = 0; j < 14; j++) px(ctx, x + Math.round(Math.sin(j * 0.6 + k) * 2), GY + 14 + j, shade(dirt[1], -0.25)); }
  if (style === 'floor' || style === 'stone') {
    flagstones(ctx, x0, GY, w, 16);
    rect(ctx, x0, GY, w, 1, '#B8A9DC');
    return;
  }
  const g = style === 'moss' ? ['#2C5E3D', '#3F8A4E', '#5BAA5E'] : [PAL.grassDark, PAL.grass, PAL.grassLight];
  rect(ctx, x0, GY - 2, w, 6, g[1]);
  rect(ctx, x0, GY - 2, w, 1, g[2]);
  for (let x = x0; x < x0 + w; x += 2) if (hash2(x, 3) > 0.55) rect(ctx, x, GY - 4 - Math.floor(hash2(x, 4) * 3), 1, 3, g[hash2(x, 5) > 0.5 ? 2 : 0]);
  // camino de tierra
  rect(ctx, x0, GY + 4, w, 9, '#A67C52'); rect(ctx, x0, GY + 4, w, 1, '#C89A68');
  for (let x = x0; x < x0 + w; x += 9) if (hash2(x, 9) > 0.5) rect(ctx, x, GY + 6 + Math.floor(hash2(x, 8) * 5), 3, 1, '#8A6040');
  for (let x = x0 + 6; x < x0 + w; x += 31) if (hash2(x, 12) > 0.4) { rect(ctx, x, GY - 4, 2, 2, hash2(x, 13) > 0.5 ? '#F7A8D0' : '#C99AF0'); px(ctx, x, GY - 4, '#FFF2C8'); }
}

/** Tronco grande en primer plano que tapa la costura entre zonas. */
function seamTrunk(ctx: Ctx, x: number, leaf = '#2C5E3D') {
  rect(ctx, x, 0, 18, GY + 6, '#3E2A22'); rect(ctx, x + 2, 0, 4, GY + 6, '#5E4034'); rect(ctx, x + 14, 0, 4, GY + 6, '#2A1A16');
  for (let y = 40; y < GY; y += 47) rect(ctx, x, y, 18, 3, '#3F8A4E');
  rect(ctx, x - 6, GY - 4, 30, 8, '#3E2A22'); rect(ctx, x - 6, GY - 4, 30, 1, '#5E4034');
  for (let i = 0; i < 4; i++) { disc(ctx, x + 9 + (i - 1.5) * 16, 8 + (i % 2) * 6, 18, leaf); disc(ctx, x + 5 + (i - 1.5) * 16, 4, 10, shade(leaf, 0.2)); }
}

function seamPillar(ctx: Ctx, x: number) {
  rect(ctx, x, 0, 18, GY, '#6E5E9A'); rect(ctx, x + 1, 0, 3, GY, '#9786C2'); rect(ctx, x + 14, 0, 4, GY, '#4C4078');
  for (let y = 8; y < GY; y += 10) { rect(ctx, x, y, 18, 1, '#4C4078'); rect(ctx, x + ((y / 10) % 2 ? 4 : 11), y - 9, 1, 9, '#4C4078'); }
  rect(ctx, x - 3, GY - 8, 24, 8, '#9786C2'); rect(ctx, x - 3, GY - 8, 24, 1, '#D6CBEE');
  vine(ctx, x + 4, 0, 120, x); vine(ctx, x + 13, 40, 90, x + 5);
}

function houseBig(ctx: Ctx, x: number, w: number, h: number, roof: string, lit: boolean) {
  const b = GY;
  rect(ctx, x, b - h, w, h, '#E9D7B4'); rect(ctx, x, b - h, 2, h, '#FFF1D2'); rect(ctx, x + w - 3, b - h, 3, h, '#C8B08A');
  for (let i = 0; i <= w; i += 12) rect(ctx, x + Math.min(i, w - 3), b - h, 3, h, '#7A4A2E');
  rect(ctx, x, b - h, w, 3, '#7A4A2E'); rect(ctx, x, b - Math.round(h / 2), w, 3, '#7A4A2E');
  for (let k = 0; k < 4; k++) rect(ctx, x + 3 + k * 12, b - h + 3 + (k % 2) * 4, 1, h / 2 - 6, '#7A4A2E');
  // tejado con tejas
  poly(ctx, [[x - 6, b - h + 1], [x + w / 2, b - h - 26], [x + w + 6, b - h + 1]], roof);
  poly(ctx, [[x - 6, b - h + 1], [x + w / 2, b - h - 26], [x + w / 2, b - h + 1]], shade(roof, 0.18));
  for (let k = 4; k < 26; k += 5) { const ww = (w + 12) * (1 - k / 27); rect(ctx, x + w / 2 - ww / 2, b - h + 1 - k, ww, 1, shade(roof, -0.3)); }
  rect(ctx, x + w - 16, b - h - 20, 6, 12, '#8E86A6'); rect(ctx, x + w - 17, b - h - 21, 8, 2, '#5E5774');
  // puerta y ventanas con contraventanas
  rect(ctx, x + w / 2 - 6, b - 20, 12, 20, '#5C3A26'); rect(ctx, x + w / 2 - 6, b - 20, 12, 2, '#3A2418'); px(ctx, x + w / 2 + 3, b - 10, PAL.gold);
  for (const wx of [x + 6, x + w - 16]) {
    rect(ctx, wx - 1, b - h + 9, 12, 11, '#3A2418');
    rect(ctx, wx, b - h + 10, 10, 9, lit ? '#FFC65A' : '#3A2E50');
    if (lit) { rect(ctx, wx, b - h + 10, 4, 3, '#FFE7A6'); rect(ctx, wx + 4, b - h + 10, 1, 9, '#7A4A2E'); }
    else { rect(ctx, wx, b - h + 10, 10, 9, '#6B4A35'); rect(ctx, wx + 4, b - h + 10, 2, 9, '#4A2E1E'); }
  }
  flowerBush(ctx, x + 2, b - 2, 5, x);
}

// ───────────────────────────── Zonas ─────────────────────────────
type Painter = (ctx: Ctx, restored: boolean) => void;

const VILLAGE: Painter = (ctx, restored) => {
  const W = REGION_W;
  skyBands(ctx, W, GY, ['#2A1B5C', '#3E2A7A', '#5C3394', '#8A4FB0', '#B86EC0', '#E08EB0', '#F2A88E']);
  stars(ctx, W, 24, 70, 1);
  cloud(ctx, 30, 96, 70); cloud(ctx, 210, 70, 90); cloud(ctx, 340, 118, 56);
  ridge(ctx, W, 214, 34, '#7A55A8', 1);
  island(ctx, 330, 150, 34, 24, 3); miniCastle(ctx, 330, 150);
  ridge(ctx, W, 244, 22, '#5E4290', 4);
  ridge(ctx, W, 262, 14, '#3E6A58', 7);
  for (let i = 0; i < 9; i++) roundTree(ctx, 20 + i * 46 + (i % 2) * 9, 268 + (i % 3) * 3, 6 + (i % 3), i % 2 ? '#3F8A4E' : '#4F9A60');
  ground(ctx, 0, W, 'grass');
  // cerca del campo
  for (let x = 30; x < 120; x += 14) { rect(ctx, x, GY - 18, 3, 18, '#8A5A3A'); rect(ctx, x, GY - 18, 3, 1, '#B07A4E'); }
  rect(ctx, 30, GY - 14, 92, 2, '#8A5A3A'); rect(ctx, 30, GY - 8, 92, 2, '#8A5A3A');
  houseBig(ctx, 136, 62, 52, '#B5462E', restored);
  houseBig(ctx, 210, 50, 44, '#5C6AB0', restored);
  // muralla de la aldea con la puerta
  const wx = 282, ww = 50, wt = GY - 110;
  rect(ctx, wx, wt, ww, GY - wt, '#8E86A6'); rect(ctx, wx, wt, 3, GY - wt, '#B8B0CC'); rect(ctx, wx + ww - 4, wt, 4, GY - wt, '#5E5774');
  for (let y = wt + 6; y < GY; y += 8) for (let x = wx + ((y >> 3) % 2) * 6; x < wx + ww; x += 12) rect(ctx, x, y, 10, 1, '#5E5774');
  for (let x = wx - 2; x < wx + ww; x += 9) { rect(ctx, x, wt - 7, 6, 7, '#8E86A6'); rect(ctx, x, wt - 7, 6, 1, '#D6CBEE'); }
  rect(ctx, wx + 8, GY - 64, 34, 64, '#5E5774'); disc(ctx, wx + 25, GY - 64, 17, '#5E5774');
  if (restored) {
    rect(ctx, wx + 11, GY - 62, 28, 62, '#FFD27A'); disc(ctx, wx + 25, GY - 62, 14, '#FFD27A');
    rect(ctx, wx + 15, GY - 56, 20, 56, '#FFE7A6');
    // hojas abiertas hacia dentro
    rect(ctx, wx + 11, GY - 60, 4, 60, '#5C3A26'); rect(ctx, wx + 35, GY - 60, 4, 60, '#5C3A26');
  } else {
    rect(ctx, wx + 11, GY - 62, 28, 62, '#6B4A35'); disc(ctx, wx + 25, GY - 62, 14, '#6B4A35');
    for (let k = 0; k < 6; k++) rect(ctx, wx + 11 + k * 5, GY - 74, 1, 74, '#4A2E1E');
    poly(ctx, [[wx + 10, GY - 48], [wx + 14, GY - 52], [wx + 42, GY - 18], [wx + 38, GY - 14]], '#3A2418');
    poly(ctx, [[wx + 38, GY - 52], [wx + 42, GY - 48], [wx + 14, GY - 14], [wx + 10, GY - 18]], '#3A2418');
    rect(ctx, wx + 20, GY - 38, 10, 9, PAL.gold); rect(ctx, wx + 23, GY - 43, 4, 5, '#B8792A'); rect(ctx, wx + 24, GY - 35, 2, 3, PAL.outline);
  }
  // plaza al otro lado
  houseBig(ctx, 356, 54, 48, '#8A4E8E', restored);
  rect(ctx, 366, GY - 16, 40, 16, '#B8B0CC'); rect(ctx, 366, GY - 16, 40, 2, '#D6CBEE'); rect(ctx, 370, GY - 13, 32, 5, PAL.water);
  rect(ctx, 383, GY - 44, 6, 28, '#8E86A6'); rect(ctx, 378, GY - 46, 16, 4, '#B8B0CC');
  if (restored) { drawVillager(ctx, 0, 338, GY - 72, 3, true); drawVillager(ctx, 1, 396, GY - 72, 3, true); }
  lantern(ctx, 270, GY - 80, restored);
};

const RIVER: Painter = (ctx, restored) => {
  const W = REGION_W;
  skyBands(ctx, W, GY, ['#2E2468', '#46358A', '#6A4AA8', '#9C6AC0', '#D890B0', '#F2B8A0']);
  cloud(ctx, 60, 80, 80, ['#B07AC8', '#E2B6E6', '#FFF0FA']); cloud(ctx, 280, 60, 70, ['#B07AC8', '#E2B6E6', '#FFF0FA']);
  ridge(ctx, W, 206, 40, '#7A5AA8', 9);
  waterfall(ctx, 300, 176, 236, 6, 0);
  ridge(ctx, W, 236, 22, '#5A6A9A', 11);
  ridge(ctx, W, 258, 12, '#3E6A6E', 13);
  for (let i = 0; i < 6; i++) pine(ctx, 40 + i * 30, 262, 22 + (i % 3) * 6, i % 2 ? '#2C5E3D' : '#356E47');
  ground(ctx, 0, 262, 'grass');
  ground(ctx, 358, W - 358, 'grass');
  // cauce del río
  rect(ctx, 262, GY + 2, 96, VIEW_H - GY, '#2E5FB0');
  rect(ctx, 262, GY + 12, 96, VIEW_H - GY, PAL.water);
  for (let i = 0; i < 26; i++) rect(ctx, 266 + (i * 37) % 88, GY + 16 + (i * 13) % 150, 8, 1, PAL.waterLight);
  for (const [x, f] of [[262, 1], [358, -1]] as const) for (let y = GY; y < VIEW_H; y += 6) rect(ctx, f > 0 ? x - 2 : x - 2, y, 4, 6, y % 12 ? '#6E5E9A' : '#5E4686');
  for (const rx of [280, 330]) { disc(ctx, rx, GY + 22, 5, PAL.stoneDark); disc(ctx, rx - 1, GY + 21, 3, PAL.stone); }
  if (restored) {
    rect(ctx, 252, GY - 1, 116, 7, PAL.wood); rect(ctx, 252, GY - 1, 116, 1, shade(PAL.wood, 0.35));
    for (let x = 254; x < 368; x += 6) rect(ctx, x, GY - 1, 1, 7, PAL.woodDark);
    for (const x of [270, 310, 350]) { rect(ctx, x, GY + 6, 4, 60, PAL.woodDark); rect(ctx, x, GY + 6, 1, 60, PAL.wood); }
    rect(ctx, 252, GY - 16, 116, 2, PAL.wood); for (let x = 252; x < 370; x += 14) rect(ctx, x, GY - 16, 2, 16, PAL.woodDark);
  } else {
    poly(ctx, [[248, GY - 1], [282, GY - 1], [292, GY + 26], [282, GY + 28]], PAL.woodDark);
    poly(ctx, [[372, GY - 1], [340, GY + 2], [330, GY + 30], [342, GY + 30]], PAL.woodDark);
    for (const x of [298, 318]) rect(ctx, x, GY + 14, 4, 40, '#4A2E1E');
  }
  // juncos y piedra de la gema
  for (let x = 236; x < 262; x += 4) rect(ctx, x, GY - 12 + (x % 8), 1, 12, '#3F8A4E');
  for (let x = 360; x < 380; x += 4) rect(ctx, x, GY - 10 + (x % 8), 1, 10, '#3F8A4E');
  disc(ctx, 396, GY - 6, 9, PAL.stoneDark); disc(ctx, 394, GY - 8, 6, PAL.stone);
  roundTree(ctx, 120, GY - 2, 10); roundTree(ctx, 196, GY - 2, 8, '#4F9A60');
};

const FOREST: Painter = (ctx, restored) => {
  const W = REGION_W;
  skyBands(ctx, W, GY, ['#14263A', '#1B3448', '#22465A', '#2C5A66', '#3A6E6E']);
  for (let i = 0; i < 18; i++) { const x = i * 24 + Math.round(hash2(i, 4) * 10); rect(ctx, x, 0, 5 + (i % 2) * 2, GY, '#2A4A56'); rect(ctx, x, 0, 1, GY, '#3A6268'); }
  ctx.globalAlpha = 0.13;
  for (const sx of [120, 260, 360]) poly(ctx, [[sx, 0], [sx + 22, 0], [sx + 70, GY], [sx + 30, GY]], '#CFFAF0');
  ctx.globalAlpha = 1;
  poly(ctx, [[130, 150], [164, 140], [164, GY], [120, GY]], '#3E5A5E'); poly(ctx, [[180, 140], [214, 150], [222, GY], [180, GY]], '#34504F');
  waterfall(ctx, 164, 140, GY - 6, 16, 0);
  rect(ctx, 140, GY - 8, 64, 8, '#4AA8C8'); rect(ctx, 140, GY - 8, 64, 1, '#BFEFFF');
  for (const [x, w] of [[60, 14], [100, 10], [236, 12], [290, 16], [350, 11]] as const) {
    rect(ctx, x, 0, w, GY, '#4A3A3A'); rect(ctx, x, 0, 3, GY, '#6A5048'); rect(ctx, x + w - 3, 0, 3, GY, '#2E2428');
    for (let y = 30; y < GY - 10; y += 41) { rect(ctx, x, y + (x % 9), w, 4, '#3F8A4E'); rect(ctx, x + 1, y + (x % 9), w - 3, 1, '#7CC46F'); }
  }
  for (let i = 0; i < 16; i++) { disc(ctx, i * 28, -4, 26, '#1E4A3A'); disc(ctx, i * 28 - 8, -8, 16, '#2C5E3D'); disc(ctx, i * 28 - 12, -12, 8, '#3F8A4E'); }
  ground(ctx, 0, W, 'moss');
  for (const [fx, fy] of [[40, GY - 2], [150, GY - 2], [270, GY - 2], [410, GY - 2]] as const) for (let k = 0; k < 5; k++) poly(ctx, [[fx, fy], [fx - 10 + k * 5, fy - 14], [fx - 8 + k * 5, fy - 13]], k % 2 ? '#3F8A4E' : '#5BAA5E');
  for (const mx of [84, 196, 336]) { rect(ctx, mx, GY - 6, 2, 6, PAL.paper); rect(ctx, mx - 3, GY - 9, 8, 3, '#E0475B'); px(ctx, mx - 1, GY - 9, PAL.white); px(ctx, mx + 2, GY - 8, PAL.white); }
  // ruina con el pedestal de la gema
  rect(ctx, 378, GY - 60, 10, 60, PAL.stoneDark); rect(ctx, 378, GY - 60, 2, 60, PAL.stone); rect(ctx, 370, GY - 66, 46, 7, PAL.stone); rect(ctx, 370, GY - 66, 46, 1, PAL.stoneLight);
  vine(ctx, 400, GY - 60, 40, 7);
  rect(ctx, 386, GY - 26, 16, 26, PAL.stone); rect(ctx, 384, GY - 28, 20, 3, PAL.stoneLight);
  if (restored) {
    // el guardián se aparta a una repisa de musgo y sonríe
    poly(ctx, [[292, GY - 60], [366, GY - 60], [372, GY], [286, GY]], '#4C5A5E'); rect(ctx, 290, GY - 62, 78, 4, '#3F8A4E'); rect(ctx, 292, GY - 63, 74, 1, '#7CC46F');
    drawGuardian(ctx, 296, GY - 62 - 78, 2, true);
    for (let i = 0; i < 5; i++) rect(ctx, 304 + i * 12, GY - 146 - (i % 2) * 4, 2, 2, '#F7A8D0');
  } else {
    drawGuardian(ctx, 296, GY - 78, 2, false);
  }
};

const CASTLE: Painter = (ctx, restored) => {
  const W = REGION_W;
  rect(ctx, 0, 0, W, GY, '#2A2248');
  for (let y = 4; y < GY; y += 10) for (let x = ((y / 10) % 2) * 10 - 10; x < W; x += 20) { rect(ctx, x + 1, y + 1, 18, 8, hash2(x, y) > 0.5 ? '#30285A' : '#2C2452'); rect(ctx, x + 1, y + 1, 18, 1, '#3A2E66'); }
  // arcos con vitrales (grises hasta que vuelve el ánimo)
  const cols = [PAL.gemSapphire, PAL.gemRuby, PAL.gemAmber, PAL.gemEmerald, PAL.gemTurquoise, '#8A4FB0'];
  for (let i = 0; i < 5; i++) {
    const ax = 30 + i * 84;
    rect(ctx, ax, 60, 56, 190, '#3A2E66'); disc(ctx, ax + 28, 62, 28, '#3A2E66');
    rect(ctx, ax + 10, 50, 36, 110, '#1A1230'); disc(ctx, ax + 28, 52, 18, '#1A1230');
    for (let j = 0; j < 7; j++) for (let k = 0; k < 3; k++) rect(ctx, ax + 11 + k * 12, 52 + j * 15, 11, 14, restored ? cols[(i + j + k) % 6] : shade('#7C7890', ((j + k) % 3) * 0.08 - 0.1));
    disc(ctx, ax + 28, 52, 14, restored ? '#7A9AE8' : '#6A6680'); disc(ctx, ax + 28, 52, 5, restored ? PAL.amber : '#8A8797');
    rect(ctx, ax + 27, 40, 2, 120, '#1A1230');
    if (restored) { ctx.globalAlpha = 0.12; poly(ctx, [[ax + 10, 160], [ax + 46, 160], [ax + 60, GY], [ax, GY]], '#FFE7A6'); ctx.globalAlpha = 1; }
  }
  for (const bx of [116, 284]) {
    const c = restored ? '#6B3FA0' : '#7C7890';
    rect(ctx, bx - 1, 70, 22, 3, '#B8792A'); rect(ctx, bx, 72, 20, 80, c); rect(ctx, bx, 72, 3, 80, shade(c, 0.2)); poly(ctx, [[bx, 152], [bx + 10, 162], [bx + 20, 152]], c);
    disc(ctx, bx + 10, 104, 5, restored ? PAL.gold : '#9C98A8');
  }
  for (const lx of [80, 250, 336]) lantern(ctx, lx, 166, restored);
  ground(ctx, 0, W, 'floor');
  // alfombra hacia el trono
  rect(ctx, 290, GY, 130, 16, restored ? '#8A2E3E' : '#5E5A70'); rect(ctx, 290, GY, 130, 2, restored ? PAL.gold : '#8A8797');
  // trono
  const tc = restored ? '#6B3FA0' : '#5E5A70';
  rect(ctx, 366, GY - 120, 40, 120, tc); rect(ctx, 366, GY - 120, 4, 120, shade(tc, 0.2)); rect(ctx, 402, GY - 120, 4, 120, shade(tc, -0.3));
  poly(ctx, [[366, GY - 120], [386, GY - 140], [406, GY - 120]], tc);
  rect(ctx, 358, GY - 50, 56, 50, shade(tc, -0.15)); rect(ctx, 358, GY - 50, 56, 4, restored ? PAL.gold : '#8A8797');
  rect(ctx, 370, GY - 112, 32, 3, restored ? PAL.gold : '#8A8797');
  // guardias inmóviles
  if (restored) { drawVillager(ctx, 0, 254, GY - 72, 3, true, true); drawVillager(ctx, 1, 318, GY - 72, 3, true, true); }
  else {
    drawVillager(ctx, 0, 268, GY - 72, 3, false, true, true); drawVillager(ctx, 1, 312, GY - 72, 3, false, true, true);
    // lanzas cruzadas que cierran el paso
    poly(ctx, [[276, GY - 70], [280, GY - 72], [338, GY - 8], [334, GY - 6]], '#8E86A6');
    poly(ctx, [[332, GY - 72], [336, GY - 70], [278, GY - 6], [274, GY - 8]], '#8E86A6');
  }
};

const TOWER: Painter = (ctx, restored) => {
  const W = REGION_W;
  skyBands(ctx, W, GY, ['#0C0A26', '#120E2E', '#1E1748', '#2E2268', '#4A3290', '#6A44A8']);
  stars(ctx, W, 70, 200, 5);
  disc(ctx, 330, 60, 18, '#FFF2C8'); disc(ctx, 336, 56, 16, '#1E1748');
  cloud(ctx, 40, 200, 90, ['#4A3A82', '#6A55A8', '#9A86D0']); cloud(ctx, 250, 214, 100, ['#4A3A82', '#6A55A8', '#9A86D0']);
  // aguja de la torre de Grisvald al fondo
  rect(ctx, 180, 30, 30, 240, '#3E3466'); rect(ctx, 180, 30, 4, 240, '#5E4E8E'); poly(ctx, [[176, 32], [214, 32], [195, -6]], '#2A1650');
  for (let y = 50; y < 240; y += 40) { rect(ctx, 192, y, 6, 10, '#1A1230'); rect(ctx, 193, y + 1, 4, 8, restored ? '#FFC65A' : '#3A2E50'); }
  // almenas del parapeto
  rect(ctx, 0, GY - 34, W, 34, '#5E5774'); rect(ctx, 0, GY - 34, W, 2, '#8E86A6');
  for (let x = 0; x < W; x += 16) { rect(ctx, x, GY - 46, 10, 12, '#5E5774'); rect(ctx, x, GY - 46, 10, 1, '#B8B0CC'); }
  for (let y = GY - 30; y < GY; y += 7) for (let x = ((y / 7) % 2) * 8; x < W; x += 16) rect(ctx, x, y, 14, 1, '#4C4560');
  ground(ctx, 0, W, 'stone');
  // portal de piedra
  const cx = 324, cy = GY - 46;
  disc(ctx, cx, cy, 44, '#8E86A6'); disc(ctx, cx, cy, 44 - 2, '#B8B0CC'); disc(ctx, cx, cy, 36, '#5E5774');
  for (let a = 0; a < 12; a++) { const ang = a * Math.PI / 6; rect(ctx, cx + Math.cos(ang) * 40 - 2, cy + Math.sin(ang) * 40 - 2, 4, 4, restored ? PAL.cyan : '#4C4560'); }
  rect(ctx, cx - 48, GY - 6, 96, 6, '#8E86A6');
  if (restored) {
    disc(ctx, cx, cy, 33, '#3D7BD9'); disc(ctx, cx, cy, 26, '#7FB6F2'); disc(ctx, cx, cy, 16, '#BFF7F8'); disc(ctx, cx, cy, 6, PAL.white);
    ctx.globalAlpha = 0.25; disc(ctx, cx, cy, 52, PAL.cyan); ctx.globalAlpha = 1;
  } else {
    disc(ctx, cx, cy, 33, '#1A1230');
    for (let i = 0; i < 5; i++) rect(ctx, cx - 20 + i * 9, cy - 10 + (i % 2) * 14, 6, 1, '#2E2650');
  }
  rect(ctx, 390, GY - 18, 12, 18, '#8E86A6'); rect(ctx, 388, GY - 20, 16, 3, '#B8B0CC');
};

const SUMMIT: Painter = (ctx, restored) => {
  const W = REGION_W;
  skyBands(ctx, W, GY, ['#0E0A26', '#1A1444', '#2C2066', '#4A2E86', restored ? '#B86EC0' : '#5A3A8A', restored ? '#F2A88E' : '#5A3A8A']);
  stars(ctx, W, 60, 160, 9);
  if (restored) { cloud(ctx, 20, 220, 90, ['#B07AC8', '#E2B6E6', '#FFF0FA']); cloud(ctx, 260, 210, 100, ['#B07AC8', '#E2B6E6', '#FFF0FA']); }
  rect(ctx, 0, 0, W, 14, '#3A2E5E'); rect(ctx, 0, 14, W, 3, '#6E5E9A');
  for (const ax of [40, 140, 240, 340]) { ctx.fillStyle = '#3A2E5E'; ctx.beginPath(); ctx.arc(ax + 50, 16, 46, 0, Math.PI); ctx.fill(); }
  for (const x of [40, 140, 240, 340]) { rect(ctx, x - 8, 0, 16, GY, '#6E5E9A'); rect(ctx, x - 8, 0, 4, GY, '#9786C2'); rect(ctx, x + 5, 0, 3, GY, '#4C4078'); rect(ctx, x - 11, GY - 16, 22, 16, '#9786C2'); rect(ctx, x - 11, GY - 16, 22, 1, '#D6CBEE'); vine(ctx, x - 3, 18, 80, x); }
  hangingBanner(ctx, 80, 50, 14, 46); hangingBanner(ctx, 384, 50, 14, 46);
  ground(ctx, 0, W, 'floor');
  rect(ctx, 270, GY, 100, 16, '#6B3FA0'); rect(ctx, 270, GY, 100, 2, PAL.gold);
  crystalPedestal(ctx, 200, GY, 0);
  // pedestal tallado del Prisma
  const px0 = 296;
  rect(ctx, px0, GY - 52, 48, 7, '#B8A9DC'); rect(ctx, px0, GY - 52, 48, 1, '#D6CBEE');
  rect(ctx, px0 + 5, GY - 45, 38, 40, '#6E5E9A'); rect(ctx, px0 + 5, GY - 45, 3, 40, '#9786C2'); rect(ctx, px0 + 40, GY - 45, 3, 40, '#4C4078');
  rect(ctx, px0 + 10, GY - 40, 28, 22, '#5C3394'); rect(ctx, px0 + 10, GY - 40, 28, 1, PAL.gold);
  poly(ctx, [[px0 + 24, GY - 36], [px0 + 29, GY - 29], [px0 + 24, GY - 22], [px0 + 19, GY - 29]], PAL.gold);
  rect(ctx, px0, GY - 6, 48, 6, '#9786C2');
  drawGrisvald(ctx, 362, GY - 85, 2.5, restored);
};

const PAINTERS: Painter[] = [VILLAGE, RIVER, FOREST, CASTLE, TOWER, SUMMIT];

const cache = new Map<string, HTMLCanvasElement>();
function regionCanvas(i: number, restored: boolean): HTMLCanvasElement {
  const key = `${i}|${restored}`;
  let c = cache.get(key);
  if (!c) {
    c = makeCanvas(REGION_W, VIEW_H);
    const ctx = c.getContext('2d')!;
    PAINTERS[i](ctx, restored);
    // costura con la zona anterior
    if (i === 0) seamTrunk(ctx, 0);
    else if (i === 3 || i === 5) seamPillar(ctx, 0);
    else seamTrunk(ctx, 0, i === 2 ? '#1E4A3A' : '#2C5E3D');
    cache.set(key, c);
  }
  return c;
}

export interface WorldState {
  heroX: number;               // borde izquierdo del héroe en coordenadas del mundo
  hero: HeroLook;
  pose: HeroPose;
  facingLeft?: boolean;
  restored: boolean[];         // por zona
  mist: number[];              // 0..1 por zona
  gems: (GemId | null)[];      // gema visible en cada zona (null si ya se recogió)
  prism: 'broken' | 'shining';
  t: number;
  reducedMotion: boolean;
  showLumi: boolean;
}

export function cameraFor(heroX: number): number {
  return Math.max(0, Math.min(WORLD_W - VIEW_W, Math.round(heroX - 64)));
}

/** Pinta la vista del mundo centrada en el héroe. */
export function renderWorld(target: HTMLCanvasElement, s: WorldState) {
  const ctx = target.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const cam = cameraFor(s.heroX);
  const t = s.reducedMotion ? 0 : s.t;
  const first = Math.floor(cam / REGION_W), last = Math.min(REGIONS - 1, Math.floor((cam + VIEW_W) / REGION_W));
  for (let i = first; i <= last; i++) {
    const x = i * REGION_W - cam;
    const m = s.mist[i] ?? 0;
    if (m > 0) ctx.filter = `grayscale(${(m * 0.85).toFixed(2)}) brightness(${(1 - m * 0.12).toFixed(2)})`;
    ctx.drawImage(regionCanvas(i, s.restored[i]), x, 0);
    ctx.filter = 'none';
    // gema flotando sobre su sitio
    const g = s.gems[i];
    const gp = GEM_LOCAL[i];
    if (g && gp) drawGem(ctx, g, x + gp[0], gp[1] + Math.round(Math.sin(t * 3) * 2), 7);
    if (i === 5) drawPrism(ctx, x + 320, GY - 76 + Math.round(Math.sin(t * 2) * 2), 16, s.prism, t);
    if (m > 0) {
      const x0 = Math.max(0, x), x1 = Math.min(VIEW_W, x + REGION_W);
      ctx.save();
      ctx.beginPath(); ctx.rect(x0, 0, x1 - x0, VIEW_H); ctx.clip();
      ctx.globalAlpha = 0.18 * m; rect(ctx, x0, 0, x1 - x0, GY + 20, PAL.mist);
      ctx.globalAlpha = 0.42 * m;
      for (let k = 0; k < 12; k++) disc(ctx, x + ((k * 47 + t * 5) % (REGION_W + 40)) - 20, GY - 14 - (k % 3) * 22, 20 + (k % 4) * 5, PAL.mist);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }
  // héroe y Lumi
  const hx = s.heroX - cam, hy = GY - HERO_H + 2;
  const bob = s.pose === 'walkB' ? -2 : 0;
  heroShadow(ctx, hx, hy, HERO_SCALE);
  drawHeroHD(ctx, s.hero, hx, hy + bob, HERO_SCALE, s.pose, !!s.facingLeft);
  if (s.showLumi) drawLumi(ctx, hx + HERO_W + 10, hy - 6, t, 'curiosa', 2);
}

/** Posición en la vista (px de arte) de la gema de una zona, para el vuelo al cinturón. */
export function gemOnScreen(i: number, heroX: number): [number, number] | null {
  const g = gemWorld(i);
  if (!g) return null;
  return [g[0] - cameraFor(heroX), g[1]];
}

