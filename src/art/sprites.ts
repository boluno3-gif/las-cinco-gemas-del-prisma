// Sprites del reino de Valcreo dibujados por código. Cada función dibuja en
// coordenadas de píxel de arte; el lienzo se escala sin suavizado.
import type { ClassId } from '../content/classes';
import type { GemId } from '../content/story';
import { PAL, rect, px, disc, poly, sprite, shade } from './pixel';

type Ctx = CanvasRenderingContext2D;

// ───────────────────────────── Héroes ─────────────────────────────
const HERO_ROWS = [
  '......kkkk......',
  '....kkhhhhkk....',
  '...khhhhHHhhk...',
  '..khhhhhhHHhhk..',
  '..khhhhhhhhhhk..',
  '.khhhssssssshhk.',
  '.khhsssssssssk..',
  '.khsswkssswkshk.',
  '.khsswkssswkshk.',
  '..kssssssssssk..',
  '...ksssmmsssk...',
  '....kkssssk.....',
  '...krrrrrrrrk...',
  '..kcrrrrrrrrck..',
  '.kccccgccgcccck.',
  '.kscccccccccsk..',
  '.ksk.cccbbcccksk',
  '...kcccbbccck...',
  '...kpppkkpppk...',
  '...kppk..kppk...',
  '...kppk..kppk...',
  '..kbbbk..kbbbk..',
  '..kBBBk..kBBBk..',
  '..kkkkk..kkkkk..',
];

export interface HeroLook {
  id: number; alias: string; hair: string; hairHi: string; skin: string; outfit: string; scarf: string; longHair: boolean; eye?: string;
}

export const HEROES: HeroLook[] = [
  { id: 1, alias: 'Arden', hair: '#2E4FBF', hairHi: '#6A8EF5', skin: '#F2C29B', outfit: '#2B3A7A', scarf: '#D9442E', longHair: false, eye: '#3A6FD8' },
  { id: 2, alias: 'Brisa', hair: '#E8578F', hairHi: '#FF9CC0', skin: '#F7CDA8', outfit: '#6B3FA0', scarf: '#F1B54A', longHair: true, eye: '#2FA88A' },
  { id: 3, alias: 'Corvo', hair: '#3B2A20', hairHi: '#7A5640', skin: '#C68A5E', outfit: '#2F6B4A', scarf: '#E0C04A', longHair: false, eye: '#6A4A2A' },
  { id: 4, alias: 'Dalia', hair: '#2A1C18', hairHi: '#6A4A38', skin: '#8E5A3A', outfit: '#B5762E', scarf: '#E8578F', longHair: true, eye: '#4A2E1E' },
  { id: 5, alias: 'Elian', hair: '#D8D4EA', hairHi: '#FFFFFF', skin: '#F0C8A8', outfit: '#5C3394', scarf: '#4DDDE0', longHair: true, eye: '#7A5AD8' },
  { id: 6, alias: 'Fenna', hair: '#B5582E', hairHi: '#E89458', skin: '#E9B48E', outfit: '#3D5A8A', scarf: '#87D7AA', longHair: false, eye: '#3E8A4A' },
];

function heroRows(look: HeroLook, pose: 'idle' | 'cheer' | 'use'): string[] {
  const rows = HERO_ROWS.map((r) => r.padEnd(16, '.').split(''));
  if (look.longHair) {
    for (let y = 6; y <= 13; y++) { rows[y][0] = 'k'; rows[y][1] = 'h'; rows[y][14] = 'h'; rows[y][15] = 'k'; }
  }
  if (pose === 'cheer') {
    // brazos arriba
    rows[15] = '.kccccccccccck..'.split('');
    rows[16] = '...kcccbbccck...'.split('');
    for (let y = 9; y <= 14; y++) { rows[y][0] = y < 11 ? 's' : 'c'; rows[y][15] = y < 11 ? 's' : 'c'; }
  }
  if (pose === 'use') {
    rows[14] = '.kccccgccgccccss'.split('');
    rows[15] = '.kscccccccccck..'.split('');
  }
  return rows.map((r) => r.join(''));
}

export function drawHero(ctx: Ctx, look: HeroLook, x: number, y: number, scale = 1, pose: 'idle' | 'cheer' | 'use' = 'idle', flip = false, grey = false) {
  const p: Record<string, string> = {
    k: PAL.outline, h: look.hair, H: look.hairHi, s: look.skin, w: PAL.white, m: shade(look.skin, -0.35),
    r: look.scarf, c: look.outfit, g: PAL.gold, b: '#8A5A3A', B: '#4A2E1E', p: '#2A2440',
  };
  if (grey) for (const k of Object.keys(p)) p[k] = greyOf(p[k]);
  sprite(ctx, heroRows(look, pose), p, x, y, scale, flip);
}

function greyOf(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const l = Math.round(((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11);
  return '#' + ((1 << 24) | (l << 16) | (l << 8) | l).toString(16).slice(1);
}

// ───────────────────────── Héroe detallado (v1.1) ─────────────────────────
// Chibi de 28×42 px de arte, vista de tres cuartos hacia la derecha, luz desde
// arriba a la izquierda. Se pinta por capas, se contornea automáticamente y se
// guarda en caché por apariencia y pose.
export const HERO_HD_W = 28;
export const HERO_HD_H = 42;
export type HeroPose = 'idle' | 'cheer' | 'use' | 'walkA' | 'walkB';
const hdCache = new Map<string, HTMLCanvasElement>();

function paintHeroHD(look: HeroLook, pose: HeroPose, grey: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = HERO_HD_W; c.height = HERO_HD_H;
  const ctx = c.getContext('2d')!;
  const g = (hex: string) => (grey ? greyOf(hex) : hex);
  const P = (x: number, y: number, w: number, h: number, col: string) => { ctx.fillStyle = g(col); ctx.fillRect(x, y + 1, w, h); };
  const hair = look.hair, hairL = look.hairHi, hairD = shade(hair, -0.32), hairDD = shade(hair, -0.55);
  const skin = look.skin, skinS = shade(skin, -0.16), skinL = shade(skin, 0.14), skinDD = shade(skin, -0.32);
  const out = look.outfit, outL = shade(out, 0.28), outD = shade(out, -0.3), outDD = shade(out, -0.5);
  const sc = look.scarf, scL = shade(sc, 0.3), scD = shade(sc, -0.3);
  const lea = '#8A5A3A', leaL = '#B07A4E', leaD = '#5E3A24', leaDD = '#3E2416';
  const pan = '#2E2848', panL = '#453E66', panD = '#1C1830';
  const gold = '#F1B54A', goldD = '#B8792A';
  const eye = look.eye ?? '#3A3A8A';

  // 1 · pelo largo por detrás
  if (look.longHair) {
    P(5, 8, 5, 19, hairD); P(6, 9, 2, 16, hair); P(5, 25, 4, 2, hairDD);
    P(20, 9, 3, 12, hairD); P(21, 10, 1, 9, hair);
  }
  // 2 · mochila y manta enrollada
  P(3, 18, 7, 11, lea); P(3, 18, 7, 2, leaL); P(3, 18, 1, 11, leaD); P(3, 28, 7, 1, leaDD);
  P(5, 22, 3, 1, leaD); P(6, 22, 1, 2, gold);
  P(2, 16, 6, 3, '#C9A06A'); P(2, 16, 6, 1, '#E6C48E'); P(2, 18, 6, 1, '#9A7444'); P(4, 16, 1, 3, '#7A5A34');
  // 3 · cola de la bufanda al viento
  P(3, 19, 6, 2, sc); P(1, 21, 5, 2, scD); P(0, 23, 3, 1, scD); P(4, 19, 4, 1, scL);
  // 4 · piernas y botas
  // Zancada: walkA abre las piernas (delantera adelante, trasera atrás); walkB las cruza con la trasera levantada.
  const bo = pose === 'walkA' ? -2 : pose === 'walkB' ? 1 : 0;   // desplazamiento pierna trasera
  const fo = pose === 'walkA' ? 2 : pose === 'walkB' ? -1 : 0;    // desplazamiento pierna delantera
  const lift = pose === 'walkB' ? 1 : 0;
  P(11 + bo, 30, 3, 5 - lift, pan); P(11 + bo, 30, 1, 5 - lift, panL);
  P(10 + bo, 34 - lift, 4, 6, leaD); P(10 + bo, 34 - lift, 4, 1, leaL); P(10 + bo, 35 - lift, 1, 4, lea); P(9 + bo, 39 - lift, 5, 1, leaDD);
  P(15 + fo, 30, 3, 5, pan); P(17 + fo, 30, 1, 5, panD);
  P(15 + fo, 34, 4, 6, lea); P(15 + fo, 34, 4, 1, leaL); P(18 + fo, 36, 2, 3, lea); P(15 + fo, 39, 6, 1, leaDD); P(15 + fo, 35, 1, 4, leaL); P(19 + fo, 37, 1, 2, leaD);
  // 5 · torso, túnica y faldón
  P(10, 18, 9, 1, out);
  P(9, 19, 11, 7, out); P(9, 19, 2, 7, outL); P(18, 19, 2, 7, outD);
  P(8, 28, 13, 3, out); P(8, 28, 2, 3, outL); P(19, 28, 2, 3, outD); P(8, 30, 13, 1, outDD);
  P(12, 28, 1, 3, outD); P(16, 28, 1, 3, outD);
  P(14, 20, 1, 6, outD); P(13, 21, 1, 1, gold); P(13, 23, 1, 1, gold);
  // correa cruzada de la mochila
  for (let i = 0; i < 7; i++) P(17 - i, 19 + i, 2, 1, i % 3 === 2 ? leaL : lea);
  // cinturón con hebilla y bolsa
  P(9, 26, 11, 2, lea); P(9, 26, 11, 1, leaL); P(13, 26, 3, 2, gold); P(14, 26, 1, 1, '#FFE09B'); P(15, 27, 1, 1, goldD);
  P(17, 27, 3, 3, leaD); P(17, 27, 3, 1, lea); P(18, 28, 1, 1, gold);
  // 6 · brazos según la pose
  const backArmIdle = () => { P(7, 19, 3, 6, outD); P(7, 19, 1, 6, out); P(7, 24, 3, 1, leaD); P(7, 25, 3, 2, skinS); P(7, 25, 1, 1, skin); };
  const frontArmIdle = () => { P(19, 19, 3, 6, out); P(19, 19, 1, 5, outL); P(21, 19, 1, 6, outD); P(19, 24, 3, 1, lea); P(19, 25, 3, 2, skin); P(21, 26, 1, 1, skinS); };
  if (pose === 'cheer') {
    P(6, 11, 3, 8, outD); P(6, 11, 1, 8, out); P(6, 10, 3, 1, leaD); P(6, 8, 3, 2, skinS); P(6, 8, 1, 1, skin);
    P(20, 11, 3, 8, out); P(20, 11, 1, 8, outL); P(22, 11, 1, 8, outD); P(20, 10, 3, 1, lea); P(20, 8, 3, 2, skin); P(22, 9, 1, 1, skinS);
  } else if (pose === 'use') {
    backArmIdle();
    P(19, 19, 6, 3, out); P(19, 19, 6, 1, outL); P(19, 21, 6, 1, outD); P(24, 19, 1, 3, lea); P(25, 19, 2, 3, skin); P(26, 21, 1, 1, skinS);
  } else {
    backArmIdle(); frontArmIdle();
    if (pose === 'walkA') { P(7, 24, 2, 1, outD); P(20, 25, 2, 1, skinS); } // balanceo leve de brazos
  }
  // 7 · bufanda al cuello con nudo
  P(9, 16, 11, 3, sc); P(9, 16, 11, 1, scL); P(9, 18, 11, 1, scD); P(17, 18, 3, 3, sc); P(18, 19, 2, 3, scD); P(17, 18, 1, 1, scL);
  // 8 · cara
  P(9, 5, 11, 1, skin); P(8, 6, 13, 8, skin); P(9, 14, 11, 1, skin); P(10, 15, 9, 1, skin); P(12, 16, 5, 1, skinS);
  P(19, 8, 2, 6, skinS); P(10, 15, 2, 1, skinS); P(17, 15, 2, 1, skinS); P(9, 6, 2, 3, skinL);
  P(7, 10, 2, 3, skin); P(7, 11, 1, 1, skinDD); // oreja
  // ojos grandes con brillo (el derecho, más lejano, algo más estrecho)
  P(11, 10, 3, 1, '#1A1230'); P(16, 10, 3, 1, '#1A1230');
  P(11, 11, 1, 2, '#FFFFFF'); P(12, 11, 2, 3, eye); P(12, 11, 1, 1, '#FFFFFF'); P(13, 13, 1, 1, shade(eye, 0.35));
  P(16, 11, 2, 3, eye); P(18, 11, 1, 2, '#FFFFFF'); P(16, 11, 1, 1, '#FFFFFF'); P(17, 13, 1, 1, shade(eye, 0.35));
  P(15, 13, 1, 1, skinDD); // nariz
  P(10, 14, 2, 1, '#F09A9A'); P(18, 14, 2, 1, '#F09A9A'); // rubor
  if (pose === 'cheer') { P(14, 15, 3, 1, '#7A2A3A'); P(15, 16, 1, 1, '#D86A7A'); }
  else { P(14, 15, 2, 1, '#8A3A3A'); }
  // cejas
  P(11, 8, 3, 1, hairDD); P(16, 8, 3, 1, hairDD);
  // 9 · pelo: casquete, flequillo en mechones y patillas
  P(11, 0, 7, 1, hair); P(9, 1, 11, 1, hair); P(7, 2, 15, 1, hair); P(6, 3, 17, 4, hair);
  P(7, 7, 15, 1, hair);
  // mechones del flequillo (dejan ver la frente)
  P(8, 8, 3, 1, hair); P(12, 8, 3, 1, hair); P(17, 8, 4, 1, hair);
  P(8, 9, 2, 1, hair); P(13, 9, 1, 1, hairD); P(19, 9, 2, 1, hair);
  P(8, 10, 1, 1, hairD); P(20, 10, 1, 1, hairD);
  // laterales
  P(6, 3, 2, 9, hair); P(6, 6, 1, 6, hairD); P(20, 6, 2, 6, hair); P(21, 7, 1, 5, hairD);
  // brillos y sombras del pelo
  P(10, 1, 5, 1, hairL); P(8, 2, 6, 1, hairL); P(7, 3, 3, 1, hairL); P(7, 4, 1, 1, hairL); P(15, 3, 2, 1, hairL);
  P(6, 7, 16, 1, hairD); P(9, 8, 1, 1, hairD); P(13, 8, 1, 1, hairD); P(18, 8, 2, 1, hairD); P(22, 5, 1, 2, hairDD);
  if (!look.longHair) {
    // puntas sueltas hacia atrás y arriba
    P(4, 3, 2, 2, hair); P(3, 5, 3, 1, hairD); P(18, 0, 3, 1, hair); P(20, 1, 3, 1, hairD); P(22, 2, 2, 2, hair); P(23, 4, 1, 1, hairD); P(9, 0, 1, 1, hair);
  } else {
    P(5, 4, 2, 6, hair); P(5, 9, 1, 3, hairD); P(22, 5, 1, 7, hair);
  }

  // 10 · contorno automático (4 vecinos) en tinta oscura
  const img = ctx.getImageData(0, 0, HERO_HD_W, HERO_HD_H);
  const d = img.data;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < HERO_HD_W && y < HERO_HD_H && d[(y * HERO_HD_W + x) * 4 + 3] > 0;
  const edge: number[] = [];
  for (let y = 0; y < HERO_HD_H; y++) for (let x = 0; x < HERO_HD_W; x++) {
    if (solid(x, y)) continue;
    if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) edge.push(x, y);
  }
  ctx.fillStyle = g('#1A1230');
  for (let i = 0; i < edge.length; i += 2) ctx.fillRect(edge[i], edge[i + 1], 1, 1);
  return c;
}

function heroHDCanvas(look: HeroLook, pose: HeroPose, grey: boolean): HTMLCanvasElement {
  const key = `${look.id}|${look.hair}|${look.outfit}|${look.scarf}|${pose}|${grey}`;
  let c = hdCache.get(key);
  if (!c) { c = paintHeroHD(look, pose, grey); hdCache.set(key, c); }
  return c;
}

/** Dibuja el héroe detallado con su esquina superior izquierda en (x, y). */
export function drawHeroHD(ctx: Ctx, look: HeroLook, x: number, y: number, scale = 1, pose: HeroPose = 'idle', flip = false, grey = false) {
  const src = heroHDCanvas(look, pose, grey);
  const prev = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  if (flip) {
    ctx.save();
    ctx.translate(Math.round(x + HERO_HD_W * scale), Math.round(y));
    ctx.scale(-1, 1);
    ctx.drawImage(src, 0, 0, HERO_HD_W * scale, HERO_HD_H * scale);
    ctx.restore();
  } else {
    ctx.drawImage(src, Math.round(x), Math.round(y), HERO_HD_W * scale, HERO_HD_H * scale);
  }
  ctx.imageSmoothingEnabled = prev;
}

/** Sombra de apoyo elíptica bajo los pies del héroe HD. */
export function heroShadow(ctx: Ctx, x: number, y: number, scale = 1) {
  ctx.globalAlpha = 0.35;
  rect(ctx, x + 7 * scale, y + 40 * scale, 15 * scale, 2 * scale, PAL.night);
  rect(ctx, x + 9 * scale, y + 39 * scale, 11 * scale, 1 * scale, PAL.night);
  ctx.globalAlpha = 1;
}

/** Retrato (busto) para la selección: cabeza y hombros del héroe detallado (24×24). */
export function drawHeroBust(ctx: Ctx, look: HeroLook, x: number, y: number, scale = 1) {
  const src = heroHDCanvas(look, 'idle', false);
  const prev = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 2, 0, 24, 24, Math.round(x), Math.round(y), 24 * scale, 24 * scale);
  ctx.imageSmoothingEnabled = prev;
}

/** Accesorio de clase (revelación y celebración). */
export function drawClassAccessory(ctx: Ctx, classId: ClassId, x: number, y: number) {
  switch (classId) {
    case 'C01': rect(ctx, x, y, 7, 6, '#7A3E2A'); rect(ctx, x + 1, y + 1, 5, 4, PAL.paper); rect(ctx, x + 3, y + 1, 1, 4, '#7A3E2A'); break;
    case 'C02': rect(ctx, x, y, 7, 6, PAL.paper); rect(ctx, x + 1, y + 2, 4, 1, PAL.grassDark); rect(ctx, x + 5, y - 2, 1, 4, PAL.outline); rect(ctx, x + 6, y - 2, 2, 2, PAL.coral); break;
    case 'C03': rect(ctx, x + 2, y - 6, 1, 12, PAL.woodDark); disc(ctx, x + 2, y - 7, 2, PAL.cyan); px(ctx, x + 2, y - 7, PAL.white); break;
    case 'C04': rect(ctx, x, y, 6, 2, '#9AA3B8'); rect(ctx, x + 5, y - 2, 2, 6, '#9AA3B8'); disc(ctx, x + 1, y - 3, 1, '#8FC8FF'); break;
    case 'C05': rect(ctx, x + 2, y - 5, 1, 9, PAL.wood); rect(ctx, x + 1, y - 7, 3, 3, '#FFA8B8'); px(ctx, x + 5, y - 7, PAL.gold); break;
    case 'C06': rect(ctx, x + 2, y - 5, 1, 8, PAL.outline); px(ctx, x + 2, y + 3, PAL.outline); rect(ctx, x + 4, y + 1, 4, 1, PAL.outline); break;
    case 'C07': rect(ctx, x, y - 1, 5, 5, '#5FE0D0'); rect(ctx, x, y - 1, 5, 1, PAL.white); rect(ctx, x + 4, y - 1, 1, 5, shade('#5FE0D0', -0.3)); break;
    case 'C08': for (let i = 0; i < 3; i++) rect(ctx, x + i * 3, y, 2, 4, '#FFF09A'); break;
    case 'C09': rect(ctx, x, y, 3, 5, '#C9B0FF'); rect(ctx, x + 4, y + 1, 3, 4, PAL.cyan); px(ctx, x + 1, y - 1, PAL.white); break;
    case 'C10': poly(ctx, [[x, y + 1], [x + 6, y - 2], [x + 6, y + 5], [x, y + 3]], '#FFC79A'); px(ctx, x + 8, y - 3, PAL.gold); px(ctx, x + 8, y - 2, PAL.gold); break;
  }
}

// ───────────────────────────── Lumi ─────────────────────────────
export function drawLumi(ctx: Ctx, cx: number, cy: number, t = 0, mood: 'curiosa' | 'pensativa' | 'alegre' = 'curiosa', scale = 1) {
  const s = scale;
  const bob = Math.round(Math.sin(t * 2 * Math.PI) * 1.5 * s);
  const y = cy + bob;
  ctx.globalAlpha = 0.25;
  disc(ctx, cx, y, 9 * s, PAL.cyan);
  ctx.globalAlpha = 1;
  // estela de facetas
  for (let i = 1; i <= 3; i++) {
    ctx.globalAlpha = 0.6 - i * 0.15;
    rect(ctx, cx - (6 + i * 4) * s, y + (i * 2) * s, 2 * s, 2 * s, PAL.cyan);
  }
  ctx.globalAlpha = 1;
  poly(ctx, [[cx, y - 7 * s], [cx + 6 * s, y], [cx, y + 7 * s], [cx - 6 * s, y]], PAL.cyan);
  poly(ctx, [[cx, y - 5 * s], [cx + 4 * s, y], [cx, y + 5 * s], [cx - 4 * s, y]], '#BFF7F8');
  disc(ctx, cx, y, Math.max(1, Math.round(2 * s)), PAL.white);
  // ojos grandes
  const ey = y - Math.round(1 * s);
  rect(ctx, cx - 3 * s, ey, Math.max(1, s), Math.max(2, 2 * s), PAL.ink);
  rect(ctx, cx + 2 * s, ey, Math.max(1, s), Math.max(2, 2 * s), PAL.ink);
  if (mood === 'alegre') rect(ctx, cx - s, y + 2 * s, 2 * s, Math.max(1, s), PAL.ink);
  if (mood === 'pensativa') px(ctx, cx + 1 * s, y + 2 * s, PAL.ink);
}

// ───────────────────────────── Grisvald ─────────────────────────────
export function drawGrisvald(ctx: Ctx, x: number, y: number, scale = 1, restored = false, silhouette = false) {
  const s = scale;
  const robe = silhouette ? '#3A3550' : restored ? '#6B3FA0' : '#7C7890';
  const robeD = silhouette ? '#2C2840' : restored ? '#4A2A78' : '#5E5A70';
  const skin = silhouette ? '#3A3550' : restored ? '#E9C2A0' : '#C9BFB6';
  const beard = silhouette ? '#3A3550' : '#E8E4F0';
  // sombrero
  poly(ctx, [[x + 8 * s, y], [x + 13 * s, y + 10 * s], [x + 3 * s, y + 10 * s]], robe);
  rect(ctx, x + 1 * s, y + 10 * s, 14 * s, 2 * s, robeD);
  // cara y barba
  rect(ctx, x + 5 * s, y + 12 * s, 6 * s, 4 * s, skin);
  if (!silhouette) { px(ctx, x + 6 * s, y + 13 * s, PAL.ink); px(ctx, x + 9 * s, y + 13 * s, PAL.ink); }
  poly(ctx, [[x + 4 * s, y + 15 * s], [x + 12 * s, y + 15 * s], [x + 8 * s, y + 23 * s]], beard);
  if (restored && !silhouette) rect(ctx, x + 7 * s, y + 16 * s, 2 * s, 1 * s, '#C05A6A');
  // túnica
  poly(ctx, [[x + 4 * s, y + 16 * s], [x + 12 * s, y + 16 * s], [x + 15 * s, y + 34 * s], [x + 1 * s, y + 34 * s]], robe);
  rect(ctx, x + 7 * s, y + 22 * s, 2 * s, 12 * s, robeD);
  // pincel
  rect(ctx, x + 14 * s, y + 18 * s, 1 * s, 10 * s, PAL.wood);
  rect(ctx, x + 13 * s, y + 16 * s, 3 * s, 3 * s, restored ? PAL.gold : '#9C98A8');
  if (restored && !silhouette) { ctx.globalAlpha = 0.4; disc(ctx, x + 14 * s, y + 17 * s, 4 * s, PAL.gold); ctx.globalAlpha = 1; }
}

// ───────────────────────────── Guardián de piedra ─────────────────────────────
export function drawGuardian(ctx: Ctx, x: number, y: number, scale = 1, happy = false) {
  const s = scale;
  const R = (a: number, b: number, w: number, h: number, c: string) => rect(ctx, x + a * s, y + b * s, w * s, h * s, c);
  const sh = ['#C8C0DC', '#A49CBC', '#857D9E', '#655E7E', '#463F5E'];
  // bloque de roca redondeado con 4 tonos y luz arriba-izquierda
  const rock = (rx: number, ry: number, w: number, h: number) => {
    R(rx + 1, ry, w - 2, h, sh[4]); R(rx, ry + 1, w, h - 2, sh[4]);
    R(rx + 1, ry + 1, w - 2, h - 2, sh[2]);
    R(rx + 1, ry + 1, w - 3, 1, sh[0]); R(rx + 1, ry + 1, 1, h - 3, sh[1]);
    R(rx + 2, ry + 2, Math.max(1, w - 5), 1, sh[1]);
    R(rx + 1, ry + h - 2, w - 2, 1, sh[3]); R(rx + w - 2, ry + 2, 1, h - 3, sh[3]);
  };
  rock(7, 31, 9, 8);       // piernas
  rock(18, 31, 9, 8);
  rock(0, 14, 7, 15);      // brazos
  rock(27, 14, 7, 15);
  rock(4, 12, 26, 20);     // cuerpo
  rock(8, 0, 18, 14);      // cabeza
  // grietas
  R(12, 22, 1, 3, sh[4]); R(13, 25, 2, 1, sh[4]); R(23, 16, 1, 4, sh[4]); R(3, 20, 2, 1, sh[4]); R(29, 24, 2, 1, sh[4]);
  // musgo con hojas y flores
  const moss = (mx: number, my: number, w: number) => { R(mx, my, w, 2, '#3F8A4E'); R(mx + 1, my - 1, w - 2, 1, '#5BAA5E'); R(mx + 1, my, Math.max(1, w - 3), 1, '#7CC46F'); R(mx + w - 1, my + 2, 1, 2, '#3F8A4E'); };
  moss(8, 0, 10); moss(19, 1, 6); moss(4, 12, 7); moss(24, 13, 6); moss(0, 14, 4); moss(28, 14, 5); moss(8, 31, 4);
  R(11, -1, 1, 1, '#F7A8D0'); R(10, -2, 1, 1, '#F7A8D0'); R(12, -2, 1, 1, '#FFF2C8'); R(21, 0, 1, 1, '#C99AF0'); R(5, 11, 1, 1, '#F7A8D0');
  // ojos luminosos con halo
  ctx.globalAlpha = 0.35; R(10, 3, 6, 6, PAL.cyan); R(18, 3, 6, 6, PAL.cyan); ctx.globalAlpha = 1;
  R(11, 4, 4, 3, sh[4]); R(19, 4, 4, 3, sh[4]);
  R(12, 5, 2, 2, PAL.cyan); R(20, 5, 2, 2, PAL.cyan); R(12, 5, 1, 1, '#E8FFFF'); R(20, 5, 1, 1, '#E8FFFF');
  if (happy) { R(14, 10, 6, 1, sh[4]); R(13, 9, 1, 1, sh[4]); R(20, 9, 1, 1, sh[4]); }
  else { R(15, 10, 4, 1, sh[4]); R(11, 3, 3, 1, sh[3]); R(20, 3, 3, 1, sh[3]); }
  // runa del pecho
  ctx.globalAlpha = 0.3; R(13, 17, 9, 9, PAL.cyan); ctx.globalAlpha = 1;
  poly(ctx, [[x + 17 * s, y + 17 * s], [x + 21 * s, y + 21 * s], [x + 17 * s, y + 25 * s], [x + 13 * s, y + 21 * s]], PAL.cyan);
  poly(ctx, [[x + 17 * s, y + 19 * s], [x + 19 * s, y + 21 * s], [x + 17 * s, y + 23 * s], [x + 15 * s, y + 21 * s]], '#BFF7F8');
  R(17, 20, 1, 1, PAL.white);
}

// ───────────────────────────── Vecinos y guardias ─────────────────────────────
const VILLAGER_LOOKS: HeroLook[] = [
  { id: 101, alias: '', hair: '#6B4A35', hairHi: '#8E6A50', skin: '#E9B48E', outfit: '#9C5A3C', scarf: '#E0C04A', longHair: false },
  { id: 102, alias: '', hair: '#C9C2D8', hairHi: '#FFFFFF', skin: '#F0C8A8', outfit: '#3D7A6A', scarf: '#F28A9A', longHair: true },
  { id: 103, alias: '', hair: '#2A1C18', hairHi: '#4A3328', skin: '#9C6644', outfit: '#5A6AB0', scarf: '#F1B54A', longHair: false },
  { id: 104, alias: '', hair: '#D9A440', hairHi: '#F7D27A', skin: '#F2C29B', outfit: '#8A4E8E', scarf: '#87D7AA', longHair: true },
];

export function drawVillager(ctx: Ctx, kind: number, x: number, y: number, scale = 1, happy = false, guard = false, grey = false) {
  const look = { ...VILLAGER_LOOKS[kind % VILLAGER_LOOKS.length] };
  if (guard) { look.outfit = '#6E7890'; look.scarf = '#C0303F'; }
  drawHero(ctx, look, x, y, scale, happy ? 'cheer' : 'idle', kind % 2 === 1, grey);
  if (guard) { rect(ctx, x + 4 * scale, y, 8 * scale, 2 * scale, '#9AA3B8'); rect(ctx, x + 7 * scale, y - 2 * scale, 2 * scale, 2 * scale, '#C0303F'); }
}

// ───────────────────────────── Gemas ─────────────────────────────
export const GEM_COLOR: Record<GemId, string> = {
  amber: PAL.gemAmber, emerald: PAL.gemEmerald, turquoise: PAL.gemTurquoise, ruby: PAL.gemRuby, sapphire: PAL.gemSapphire,
};

/** Cada gema tiene una talla distinta para no depender del color. */
export function drawGem(ctx: Ctx, gem: GemId, cx: number, cy: number, r: number, empty = false) {
  const c = empty ? '#3A2E5E' : GEM_COLOR[gem];
  const dark = shade(c, -0.4);
  const light = shade(c, 0.5);
  let pts: [number, number][];
  switch (gem) {
    case 'amber': pts = Array.from({ length: 6 }, (_, i) => [cx + r * Math.cos(i * Math.PI / 3 + Math.PI / 6), cy + r * Math.sin(i * Math.PI / 3 + Math.PI / 6)] as [number, number]); break; // hexágono
    case 'emerald': pts = [[cx - r * 0.6, cy - r], [cx + r * 0.6, cy - r], [cx + r, cy - r * 0.5], [cx + r, cy + r * 0.5], [cx + r * 0.6, cy + r], [cx - r * 0.6, cy + r], [cx - r, cy + r * 0.5], [cx - r, cy - r * 0.5]]; break; // octógono alto
    case 'turquoise': pts = Array.from({ length: 12 }, (_, i) => [cx + r * Math.cos(i * Math.PI / 6), cy + r * Math.sin(i * Math.PI / 6)] as [number, number]); break; // cabujón redondo
    case 'ruby': pts = [[cx, cy + r], [cx - r, cy - r * 0.2], [cx - r * 0.5, cy - r], [cx + r * 0.5, cy - r], [cx + r, cy - r * 0.2]]; break; // talla corazón / escudo
    case 'sapphire': pts = [[cx, cy - r], [cx + r * 0.75, cy], [cx, cy + r], [cx - r * 0.75, cy]]; break; // rombo
  }
  if (empty) {
    // engaste vacío con la misma talla: la forma identifica la gema sin color
    poly(ctx, pts, '#8E7AB8');
    poly(ctx, pts.map(([x, y]) => [cx + (x - cx) * 0.72, cy + (y - cy) * 0.72] as [number, number]), '#1E1838');
    return;
  }
  poly(ctx, pts, dark);
  const inner = pts.map(([x, y]) => [cx + (x - cx) * 0.7, cy + (y - cy) * 0.7] as [number, number]);
  poly(ctx, inner, c);
  poly(ctx, [[cx - r * 0.35, cy - r * 0.45], [cx, cy - r * 0.6], [cx - r * 0.05, cy - r * 0.15]], light);
  px(ctx, cx - r * 0.3, cy - r * 0.4, PAL.white);
}

// ───────────────────────────── Prisma ─────────────────────────────
export function drawPrism(ctx: Ctx, cx: number, cy: number, r: number, state: 'broken' | 'whole' | 'shining', t = 0) {
  if (state === 'shining') {
    // halo escalonado (tres anillos suaves), sin destellos bruscos
    const k = 0.04 * Math.sin(t * 3);
    ctx.globalAlpha = 0.08 + k; disc(ctx, cx, cy, Math.round(r * 1.9), PAL.cyan);
    ctx.globalAlpha = 0.12 + k; disc(ctx, cx, cy, Math.round(r * 1.45), PAL.cyan);
    ctx.globalAlpha = 0.18 + k; disc(ctx, cx, cy, Math.round(r * 1.1), '#BFF7F8');
    ctx.globalAlpha = 1;
  }
  const col = state === 'broken' ? '#7FA6B8' : PAL.cyan;
  if (state === 'broken') {
    poly(ctx, [[cx - 1, cy - r], [cx - r * 0.6, cy - 1], [cx - 2, cy + r * 0.4]], col);
    poly(ctx, [[cx + 2, cy - r + 2], [cx + r * 0.6, cy], [cx + 2, cy + r]], shade(col, -0.2));
    poly(ctx, [[cx - r * 0.5, cy + 2], [cx - 1, cy + r], [cx - r * 0.2, cy + r * 0.3]], shade(col, 0.2));
    return;
  }
  poly(ctx, [[cx, cy - r], [cx + r * 0.6, cy - r * 0.1], [cx, cy + r], [cx - r * 0.6, cy - r * 0.1]], col);
  poly(ctx, [[cx, cy - r], [cx + r * 0.6, cy - r * 0.1], [cx, cy - r * 0.1]], '#BFF7F8');
  poly(ctx, [[cx, cy - r * 0.1], [cx + r * 0.6, cy - r * 0.1], [cx, cy + r]], shade(PAL.cyan, -0.3));
  px(ctx, cx - 2, cy - r * 0.5, PAL.white);
}

// ───────────────────────────── Emblemas de clase (16×16) ─────────────────────────────
export function drawEmblem(ctx: Ctx, classId: ClassId, x: number, y: number, s = 1, color?: string) {
  const c = color ?? PAL.ink;
  const R = (a: number, b: number, w: number, h: number, col = c) => rect(ctx, x + a * s, y + b * s, w * s, h * s, col);
  switch (classId) {
    case 'C01': R(1, 5, 6, 9); R(9, 5, 6, 9); R(2, 6, 4, 7, PAL.paper); R(10, 6, 4, 7, PAL.paper); R(9, 0, 6, 4); R(10, 4, 1, 1); break; // libro con bocadillo
    case 'C02': R(1, 3, 12, 11); R(2, 4, 10, 9, PAL.paper); R(3, 10, 6, 1); R(8, 6, 1, 5); R(12, 0, 1, 7); R(13, 0, 3, 2); break; // plano con bandera
    case 'C03': R(1, 2, 2, 12); R(1, 2, 4, 2); R(1, 12, 4, 2); R(13, 2, 2, 12); R(11, 2, 4, 2); R(11, 12, 4, 2); R(7, 5, 2, 6); R(5, 7, 6, 2); break; // corchetes con chispa
    case 'C04': R(0, 2, 16, 12); R(1, 5, 14, 8, PAL.paper); R(1, 3, 2, 1, PAL.paper); R(4, 3, 2, 1, PAL.paper); R(9, 7, 4, 4); R(10, 8, 2, 2, PAL.paper); break; // ventana con engranaje
    case 'C05': R(2, 9, 3, 6); R(4, 7, 3, 3); R(6, 5, 3, 3); R(8, 3, 3, 3); R(12, 0, 1, 5); R(10, 2, 5, 1); break; // pincel con estrella
    case 'C06': R(6, 0, 4, 2); R(5, 2, 6, 6); R(7, 8, 2, 4); R(7, 3, 2, 3, PAL.paper); R(1, 13, 14, 2); break; // plumilla con trazo
    case 'C07': R(3, 4, 10, 10); R(3, 1, 10, 3); R(13, 4, 2, 10); R(4, 5, 8, 8, PAL.paper); break; // cubo iluminado
    case 'C08': R(1, 6, 3, 8); R(1, 3, 3, 3); R(7, 4, 3, 8); R(7, 1, 3, 3); R(12, 8, 3, 6); R(12, 5, 3, 3); break; // tres poses
    case 'C09': R(7, 0, 2, 2); R(5, 2, 6, 6); R(3, 8, 10, 2); R(1, 12, 3, 3); R(12, 12, 3, 3); R(4, 10, 1, 2); R(11, 10, 1, 2); break; // prisma con nodos
    case 'C10': R(1, 6, 3, 5); R(4, 4, 2, 9); R(6, 2, 2, 13); R(11, 1, 2, 7); R(9, 7, 4, 3); break; // megáfono con nota
  }
}

// ───────────────────────────── Objetos del escenario (32×32) ─────────────────────────────
export function drawObjectIcon(ctx: Ctx, objectId: string, x: number, y: number, s = 1, tried = false) {
  const R = (a: number, b: number, w: number, h: number, col: string) => rect(ctx, x + a * s, y + b * s, w * s, h * s, col);
  const D = (a: number, b: number, r: number, col: string) => disc(ctx, x + a * s, y + b * s, r * s, col);
  const P = (pts: [number, number][], col: string) => poly(ctx, pts.map(([a, b]) => [x + a * s, y + b * s] as [number, number]), col);
  const book = (cover: string, glow = false) => {
    if (glow) { ctx.globalAlpha = 0.35; D(16, 16, 14, PAL.cyan); ctx.globalAlpha = 1; }
    R(4, 8, 24, 18, PAL.outline); R(5, 9, 11, 16, PAL.paper); R(16, 9, 11, 16, shade(PAL.paper, -0.08));
    R(15, 8, 2, 18, cover); for (let i = 0; i < 4; i++) { R(7, 12 + i * 3, 7, 1, PAL.paperShadow); R(18, 12 + i * 3, 7, 1, PAL.paperShadow); }
    R(4, 24, 24, 3, cover);
  };
  const runes = (bg: string, glow: string) => {
    R(4, 6, 24, 20, PAL.outline); R(5, 7, 22, 18, bg);
    for (let i = 0; i < 3; i++) { R(8 + i * 7, 11, 4, 4, glow); R(9 + i * 7, 17, 2, 4, glow); }
  };
  const banner = (cloth: string, emblem?: string) => {
    R(6, 3, 20, 2, PAL.wood); R(8, 5, 16, 20, cloth); P([[8, 25], [16, 30], [24, 25]], cloth);
    if (emblem) { D(16, 15, 4, emblem); }
  };
  const lantern = (lit: boolean) => {
    R(10, 4, 12, 2, PAL.outline); R(9, 6, 14, 18, PAL.outline); R(11, 8, 10, 14, lit ? PAL.amber : '#4A4458');
    R(12, 24, 8, 3, PAL.outline); if (lit) { ctx.globalAlpha = 0.3; D(16, 15, 12, PAL.gold); ctx.globalAlpha = 1; }
  };
  const cauldron = (liquid: string) => {
    R(5, 14, 22, 12, PAL.outline); R(7, 12, 18, 3, PAL.outline); R(8, 13, 16, 2, liquid);
    R(6, 26, 3, 3, PAL.outline); R(23, 26, 3, 3, PAL.outline); D(12, 9, 2, liquid); D(19, 6, 2, liquid);
  };
  const horn = (col: string) => {
    P([[4, 18], [20, 8], [28, 6], [28, 16], [20, 16], [6, 22]], col); R(26, 5, 3, 12, PAL.gold); R(8, 18, 4, 2, PAL.woodDark);
  };
  const panel = (frame: string) => {
    R(6, 3, 20, 26, PAL.outline); R(8, 5, 16, 22, frame); R(10, 8, 12, 4, PAL.paper); D(16, 19, 4, PAL.gold); D(16, 19, 2, PAL.coral);
  };
  const map = (water: boolean) => {
    R(3, 6, 26, 20, PAL.paperShadow); R(4, 7, 24, 18, PAL.paper);
    if (water) R(14, 7, 4, 18, PAL.waterLight); else R(4, 18, 24, 2, PAL.stoneDark);
    for (let i = 0; i < 4; i++) R(6 + i * 5, 20 - i * 3, 2, 2, PAL.coral); R(24, 9, 1, 6, PAL.outline); R(25, 9, 3, 2, PAL.coral);
  };
  const lathe = (stone: string) => {
    R(4, 24, 24, 4, PAL.woodDark); R(6, 22, 3, 2, PAL.outline); R(23, 22, 3, 2, PAL.outline);
    R(10, 6, 12, 17, stone); R(10, 6, 12, 2, shade(stone, 0.3)); R(19, 6, 3, 17, shade(stone, -0.25)); R(12, 12, 8, 2, shade(stone, -0.15));
  };
  const crystal = (col: string) => {
    P([[16, 2], [24, 12], [20, 28], [12, 28], [8, 12]], shade(col, -0.3)); P([[16, 4], [21, 12], [16, 26], [12, 12]], col); P([[16, 4], [21, 12], [16, 12]], shade(col, 0.5));
  };
  switch (objectId) {
    case 'r1-libro': book('#7A3E2A'); break;
    case 'r1-panel': panel(PAL.wood); break;
    case 'r1-fragua': R(4, 16, 24, 12, PAL.stoneDark); R(6, 18, 20, 6, PAL.outline); R(8, 20, 16, 3, '#F27A3A'); R(10, 21, 4, 1, PAL.amber); R(18, 6, 6, 10, PAL.stoneDark); D(12, 10, 3, '#9AA3B8'); R(8, 13, 10, 2, PAL.woodDark); break;
    case 'r1-campana': R(15, 2, 2, 4, PAL.woodDark); P([[16, 5], [24, 22], [8, 22]], PAL.gold); R(7, 22, 18, 3, shade(PAL.gold, -0.3)); D(16, 26, 2, shade(PAL.gold, -0.4)); R(11, 10, 2, 8, shade(PAL.gold, 0.4)); break;
    case 'r2-mapa': map(true); break;
    case 'r2-barca': P([[3, 18], [29, 18], [24, 26], [8, 26]], PAL.wood); R(8, 20, 16, 2, PAL.woodDark); R(15, 4, 2, 14, PAL.woodDark); P([[17, 5], [26, 14], [17, 14]], PAL.paper); R(9, 21, 2, 2, PAL.cyan); R(14, 21, 2, 2, PAL.cyan); R(19, 21, 2, 2, PAL.cyan); break;
    case 'r2-botes': for (const [i, col] of [[0, PAL.gemSapphire], [1, '#F2894A'], [2, '#FFF2C8']] as [number, string][]) { R(3 + i * 9, 12, 8, 14, PAL.outline); R(4 + i * 9, 14, 6, 11, col); R(4 + i * 9, 12, 6, 2, shade(col, 0.3)); } R(24, 3, 2, 10, PAL.wood); R(23, 1, 4, 3, PAL.paper); break;
    case 'r2-cantera': lathe(PAL.stone); break;
    case 'r3-pergamino': R(6, 6, 20, 20, PAL.paper); R(4, 4, 24, 4, PAL.paperShadow); R(4, 24, 24, 4, PAL.paperShadow); for (let i = 0; i < 4; i++) R(9, 11 + i * 3, 14, 1, PAL.paperShadow); break;
    case 'r3-runas': runes(PAL.stone, PAL.cyan); break;
    case 'r3-estandarte': banner('#F7F1FF'); break;
    case 'r3-teatrillo': R(3, 4, 26, 24, PAL.woodDark); R(6, 7, 20, 15, '#FFE9B8'); R(3, 4, 26, 3, '#C0303F'); P([[10, 22], [13, 13], [16, 22]], PAL.outline); D(13, 11, 2, PAL.outline); P([[18, 22], [21, 15], [24, 22]], PAL.outline); break;
    case 'r4-estandartes': banner('#9C98A8', '#7C7890'); break;
    case 'r4-lienzo': R(5, 3, 22, 24, PAL.wood); R(7, 5, 18, 20, PAL.paper); D(16, 13, 5, '#E9C2A0'); R(11, 6, 10, 3, PAL.gold); R(9, 25, 2, 5, PAL.woodDark); R(21, 25, 2, 5, PAL.woodDark); break;
    case 'r4-lamparas': lantern(false); break;
    case 'r4-cuerno': horn('#E8D8B0'); break;
    case 'r5-muro': for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) R(3 + i * 9 + (j % 2) * 4, 4 + j * 7, 8, 6, j % 2 ? PAL.stone : PAL.stoneLight); R(22, 2, 6, 3, PAL.gemSapphire); break;
    case 'r5-atril': R(14, 14, 4, 14, PAL.woodDark); R(8, 26, 16, 3, PAL.woodDark); P([[5, 6], [27, 6], [25, 15], [7, 15]], PAL.wood); R(9, 8, 14, 5, PAL.paper); D(16, 10, 2, PAL.cyan); break;
    case 'r5-botas': R(5, 8, 8, 14, '#B5582E'); R(5, 20, 12, 6, '#B5582E'); R(17, 6, 8, 14, '#B5582E'); R(17, 18, 12, 6, '#B5582E'); R(5, 25, 12, 2, PAL.outline); R(17, 23, 12, 2, PAL.outline); P([[2, 12], [5, 10], [5, 16]], PAL.white); P([[14, 10], [17, 8], [17, 14]], PAL.white); break;
    case 'r5-cristal': crystal('#7FB6F2'); break;
    case 'f-C01': book('#5C3394', true); break;
    case 'f-C02': map(false); break;
    case 'f-C03': runes(PAL.stoneDark, PAL.gold); break;
    case 'f-C04': panel('#5C3394'); break;
    case 'f-C05': R(14, 12, 4, 18, PAL.wood); R(13, 6, 6, 7, PAL.gold); P([[13, 6], [19, 6], [16, 1]], '#FFF2C8'); ctx.globalAlpha = 0.4; D(16, 6, 8, PAL.cyan); ctx.globalAlpha = 1; break;
    case 'f-C06': R(5, 3, 22, 24, PAL.wood); R(7, 5, 18, 20, PAL.paper); D(16, 14, 5, '#C9BFB6'); P([[12, 9], [20, 9], [16, 3]], '#7C7890'); P([[12, 17], [20, 17], [16, 23]], '#E8E4F0'); break;
    case 'f-C07': R(8, 22, 16, 6, PAL.stoneDark); R(11, 12, 10, 10, PAL.stone); R(9, 8, 14, 4, PAL.stoneLight); for (let i = 0; i < 5; i++) D(10 + i * 3, 6, 1, [PAL.gemAmber, PAL.gemEmerald, PAL.gemTurquoise, PAL.gemRuby, PAL.gemSapphire][i]); break;
    case 'f-C08': for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; D(16 + Math.cos(a) * 10, 16 + Math.sin(a) * 10, 3, [PAL.gemAmber, PAL.gemEmerald, PAL.gemTurquoise, PAL.gemRuby, PAL.gemSapphire][i]); } D(16, 16, 2, PAL.white); break;
    case 'f-C09': crystal('#9C98A8'); ctx.globalAlpha = 0.5; D(16, 16, 4, PAL.night); ctx.globalAlpha = 1; break;
    case 'f-C10': horn(PAL.gold); break;
    default: R(6, 6, 20, 20, PAL.lilac);
  }
  if (tried) { R(24, 0, 8, 8, PAL.mint); R(26, 4, 2, 2, PAL.ink); R(28, 2, 2, 2, PAL.ink); }
}
