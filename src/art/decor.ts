// Piezas de decorado del acabado v1.1: castillo con tejados violeta, islas
// flotantes con cascadas, nubes con volumen, columnas con enredaderas,
// faroles, estandartes y pedestales de cristal. Luz cálida desde arriba a la
// izquierda; reflejos cian solo junto al Prisma y los cristales.
import { PAL, rect, px, disc, poly, shade, hash2 } from './pixel';

type Ctx = CanvasRenderingContext2D;

const STONE = { hi: '#D6CBEE', lt: '#B8A9DC', base: '#9786C2', dk: '#6E5E9A', dd: '#4C4078' };
const ROOF = { hi: '#A77AE0', lt: '#7C4CC0', base: '#5C3394', dk: '#3E2270', dd: '#2A1650' };
const WIN = { glow: '#FFE7A6', lit: '#FFC65A', frame: '#2A1E48' };

/** Nube con volumen: sombra abajo-derecha, cuerpo y brillos arriba-izquierda. */
export function cloud(ctx: Ctx, x: number, y: number, w: number, pal: [string, string, string] = ['#9A78C8', '#C9A8EC', '#F3E2FF']) {
  const n = Math.max(3, Math.round(w / 10));
  const parts: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const fx = i / (n - 1);
    const r = Math.round(5 + 6 * Math.sin(fx * Math.PI) + hash2(i, w) * 3);
    parts.push([x + fx * w, y - r * 0.4, r]);
  }
  for (const [cx, cy, r] of parts) disc(ctx, cx + 2, cy + 3, r, pal[0]);
  rect(ctx, x, y, w, 4, pal[0]);
  for (const [cx, cy, r] of parts) disc(ctx, cx, cy, r, pal[1]);
  rect(ctx, x + 2, y - 1, w - 4, 3, pal[1]);
  for (const [cx, cy, r] of parts) if (r > 6) disc(ctx, cx - r * 0.3, cy - r * 0.35, Math.round(r * 0.45), pal[2]);
}

/** Torre con tejado cónico, ventanas cálidas y banderola. */
function tower(ctx: Ctx, x: number, base: number, w: number, top: number, roofH: number, windows: [number, number][], flag = '#E0475B') {
  rect(ctx, x, top, w, base - top, STONE.base);
  rect(ctx, x, top, 1, base - top, STONE.lt);
  rect(ctx, x + 1, top, 1, base - top, STONE.hi);
  rect(ctx, x + w - 2, top, 2, base - top, STONE.dk);
  for (let y = top + 4; y < base; y += 5) for (let i = 0; i < w; i += 4) if (hash2(x + i, y) > 0.55) rect(ctx, x + i + ((y >> 2) % 2) * 2, y, 3, 1, STONE.dk);
  // cornisa
  rect(ctx, x - 1, top, w + 2, 2, STONE.lt); rect(ctx, x - 1, top + 2, w + 2, 1, STONE.dd);
  // tejado cónico con lado iluminado y lado en sombra
  const cx = x + w / 2;
  poly(ctx, [[x - 2, top + 1], [x + w + 2, top + 1], [cx, top - roofH]], ROOF.base);
  poly(ctx, [[x - 2, top + 1], [cx - 1, top + 1], [cx, top - roofH]], ROOF.lt);
  poly(ctx, [[cx + 2, top + 1], [x + w + 2, top + 1], [cx, top - roofH]], ROOF.dk);
  rect(ctx, x - 2, top, w + 4, 1, ROOF.dd);
  for (let k = 0; k < roofH; k += 4) { const ww = Math.round((w + 4) * (1 - k / roofH)); rect(ctx, cx - ww / 2, top - k, ww, 1, ROOF.dd); }
  px(ctx, cx - 2, top - roofH + 4, ROOF.hi);
  // remate y banderola
  rect(ctx, cx, top - roofH - 5, 1, 6, '#F1B54A');
  rect(ctx, cx + 1, top - roofH - 5, 4, 2, flag);
  px(ctx, cx + 5, top - roofH - 4, flag);
  for (const [wx, wy] of windows) window1(ctx, x + wx, wy);
}

/** Ventana en arco con luz cálida (2×4). */
function window1(ctx: Ctx, x: number, y: number) {
  rect(ctx, x - 1, y - 1, 4, 6, WIN.frame);
  rect(ctx, x, y, 2, 4, WIN.lit);
  px(ctx, x, y, WIN.glow);
  rect(ctx, x, y + 2, 2, 1, '#E89A3A');
}

/** Castillo de la academia: torre central, torreones, muralla almenada y puerta iluminada.
 *  cx es el centro y base la línea del suelo. Devuelve las ventanas para el parpadeo. */
export function castle(ctx: Ctx, cx: number, base: number): [number, number][] {
  const wins: [number, number][] = [];
  const T = (dx: number, w: number, top: number, roof: number, wn: [number, number][], flag?: string) => {
    tower(ctx, cx + dx, base, w, base + top, roof, wn.map(([a, b]) => [a, base + b] as [number, number]), flag);
    for (const [a, b] of wn) wins.push([cx + dx + a, base + b]);
  };
  // fondo
  T(-52, 12, -60, 18, [[5, -50], [5, -38]], '#4DDDE0');
  T(40, 12, -64, 18, [[5, -54], [5, -40]], '#F1B54A');
  // torreón principal con tejado a cuatro aguas
  rect(ctx, cx - 26, base - 52, 52, 52, STONE.base);
  rect(ctx, cx - 26, base - 52, 2, 52, STONE.lt); rect(ctx, cx + 22, base - 52, 4, 52, STONE.dk);
  for (let y = base - 48; y < base; y += 5) for (let i = -24; i < 24; i += 5) if (hash2(cx + i, y) > 0.5) rect(ctx, cx + i, y, 3, 1, STONE.dk);
  poly(ctx, [[cx - 29, base - 51], [cx + 29, base - 51], [cx + 18, base - 68], [cx - 18, base - 68]], ROOF.base);
  poly(ctx, [[cx - 29, base - 51], [cx, base - 51], [cx, base - 68], [cx - 18, base - 68]], ROOF.lt);
  rect(ctx, cx - 29, base - 52, 58, 1, ROOF.dd);
  for (let k = 4; k < 17; k += 4) rect(ctx, cx - 29 + k * 0.65, base - 51 - k, 58 - k * 1.3, 1, ROOF.dk);
  for (const wx of [-18, -8, 6, 16]) { window1(ctx, cx + wx, base - 44); wins.push([cx + wx, base - 44]); }
  for (const wx of [-13, 11]) { window1(ctx, cx + wx, base - 30); wins.push([cx + wx, base - 30]); }
  // torre central alta
  T(-8, 16, -88, 26, [[7, -80], [4, -66], [10, -66]], '#E0475B');
  // reloj / rosetón con el Prisma
  disc(ctx, cx, base - 56, 4, STONE.dd); disc(ctx, cx, base - 56, 3, '#2A1E48'); poly(ctx, [[cx, base - 59], [cx + 2, base - 56], [cx, base - 53], [cx - 2, base - 56]], PAL.cyan);
  // torreones delanteros
  T(-46, 14, -40, 16, [[5, -32], [5, -20]]);
  T(32, 14, -44, 16, [[5, -36], [5, -22]], '#87D7AA');
  // muralla almenada y puerta
  rect(ctx, cx - 64, base - 22, 128, 22, STONE.base);
  rect(ctx, cx - 64, base - 22, 128, 2, STONE.lt);
  rect(ctx, cx - 64, base - 3, 128, 3, STONE.dk);
  for (let i = -64; i < 64; i += 6) rect(ctx, cx + i, base - 26, 4, 4, STONE.base), rect(ctx, cx + i, base - 26, 4, 1, STONE.hi);
  for (let y = base - 18; y < base - 3; y += 5) for (let i = -62; i < 62; i += 6) if (hash2(i + 9, y) > 0.45) rect(ctx, cx + i + ((y >> 2) % 2) * 3, y, 4, 1, STONE.dk);
  rect(ctx, cx - 7, base - 15, 14, 15, STONE.dd); disc(ctx, cx, base - 15, 7, STONE.dd);
  rect(ctx, cx - 5, base - 13, 10, 13, '#3A2440'); disc(ctx, cx, base - 13, 5, '#3A2440');
  rect(ctx, cx - 4, base - 9, 8, 9, '#F1A84A'); rect(ctx, cx - 3, base - 8, 6, 8, WIN.lit); rect(ctx, cx - 1, base - 9, 2, 9, '#B8692A');
  // torrecillas exteriores
  T(-68, 10, -32, 12, [[4, -24]]);
  T(58, 10, -30, 12, [[4, -22]]);
  // estandartes violeta en la muralla
  for (const bx of [-30, 22]) { rect(ctx, cx + bx, base - 20, 6, 11, ROOF.base); rect(ctx, cx + bx, base - 20, 2, 11, ROOF.lt); poly(ctx, [[cx + bx, base - 9], [cx + bx + 3, base - 6], [cx + bx + 6, base - 9]], ROOF.base); px(ctx, cx + bx + 3, base - 15, PAL.gold); }
  return wins;
}

/** Isla flotante: hierba con matas, roca estratificada en cuña, raíces y cristales. */
export function island(ctx: Ctx, cx: number, top: number, halfW: number, depth: number, seed = 1) {
  const rock = ['#8A6EAE', '#73589A', '#5E4686', '#4A3672', '#38285C'];
  for (let dx = -halfW; dx <= halfW; dx++) {
    const f = Math.abs(dx) / halfW;
    const d = Math.round(depth * Math.pow(1 - Math.pow(f, 1.5), 1.2) + (hash2(dx, seed) - 0.5) * 4);
    for (let k = 0; k < d; k++) {
      const band = Math.min(rock.length - 1, Math.floor((k / Math.max(1, d)) * rock.length + (dx > 0 ? 0.6 : 0)));
      px(ctx, cx + dx, top + 2 + k, rock[band]);
    }
    if (hash2(dx, seed + 9) > 0.86 && d > 6) { // raíces colgantes
      const L = 3 + Math.floor(hash2(dx, seed + 3) * 8);
      rect(ctx, cx + dx, top + 2 + Math.floor(d * 0.3), 1, L, '#3F7A4A');
    }
  }
  // vetas
  for (let i = 0; i < 6; i++) rect(ctx, cx - halfW * 0.6 + hash2(i, seed) * halfW * 1.1, top + 6 + i * (depth / 8), 6 + hash2(seed, i) * 8, 1, '#4A3672');
  // cristal incrustado
  poly(ctx, [[cx - halfW * 0.3, top + depth * 0.45], [cx - halfW * 0.3 + 3, top + depth * 0.45 - 5], [cx - halfW * 0.3 + 6, top + depth * 0.45]], '#7FE8EA');
  // hierba
  rect(ctx, cx - halfW - 1, top - 1, halfW * 2 + 3, 4, PAL.grass);
  rect(ctx, cx - halfW - 1, top - 1, halfW * 2 + 3, 1, PAL.grassLight);
  for (let dx = -halfW; dx <= halfW; dx += 3) {
    if (hash2(dx, seed + 5) > 0.5) rect(ctx, cx + dx, top - 2, 1, 1, PAL.grassLight);
    if (hash2(dx, seed + 6) > 0.7) rect(ctx, cx + dx, top + 3, 2, 2 + Math.floor(hash2(dx, 2) * 3), PAL.grassDark);
  }
}

/** Cascada animada que cae desde el borde de una isla. */
export function waterfall(ctx: Ctx, x: number, y0: number, y1: number, w: number, t: number) {
  rect(ctx, x, y0, w, y1 - y0, '#6FBDEB');
  rect(ctx, x, y0, 1, y1 - y0, '#BFEFFF');
  rect(ctx, x + w - 1, y0, 1, y1 - y0, '#3F86C8');
  const off = Math.floor(t * 30);
  for (let y = y0; y < y1; y++) for (let i = 1; i < w - 1; i++) if (((y - off + i * 7) % 9) === 0) px(ctx, x + i, y, '#E8FBFF');
  ctx.globalAlpha = 0.7;
  for (let i = 0; i < 4; i++) disc(ctx, x + w / 2 + (i - 1.5) * 4, y1 + 1, 3 + (i % 2), '#F2FAFF');
  ctx.globalAlpha = 1;
}

export function roundTree(ctx: Ctx, x: number, base: number, r: number, leaf: string = PAL.leaf) {
  rect(ctx, x - 1, base - r, 3, r, PAL.woodDark);
  disc(ctx, x + 1, base - r - r * 0.6, r, shade(leaf, -0.3));
  disc(ctx, x - 1, base - r - r * 0.75, Math.round(r * 0.8), leaf);
  disc(ctx, x - Math.round(r * 0.35), base - r - r, Math.round(r * 0.45), shade(leaf, 0.25));
}

export function pine(ctx: Ctx, x: number, base: number, h: number, col: string) {
  for (let k = 0; k < h; k++) {
    const w = Math.round((k / h) * h * 0.45) + 1;
    rect(ctx, x - w / 2, base - h + k, w, 1, (k % 4 === 0) ? shade(col, 0.15) : col);
  }
  rect(ctx, x, base, 1, 2, PAL.woodDark);
}

/** Hoja de enredadera de 3 px con brillo. */
function leaf(ctx: Ctx, x: number, y: number, v: number) {
  const cols = ['#2C5E3D', '#3F8A4E', '#5BAA5E', '#7CC46F'];
  rect(ctx, x, y, 2, 2, cols[1 + (v % 2)]);
  px(ctx, x + (v % 2 ? 1 : 0), y, cols[3]);
  px(ctx, x + (v % 2 ? 0 : 1), y + 1, cols[0]);
}

/** Enredadera que baja ondulando con hojas y flores. */
export function vine(ctx: Ctx, x: number, y0: number, len: number, seed: number) {
  for (let k = 0; k < len; k++) {
    const vx = x + Math.round(Math.sin((k + seed * 7) * 0.22) * 2);
    px(ctx, vx, y0 + k, '#2C5E3D');
    if (k % 3 === 0) leaf(ctx, vx + (k % 6 === 0 ? -2 : 1), y0 + k, k + seed);
    if (hash2(k, seed) > 0.93) { rect(ctx, vx - 1, y0 + k, 2, 2, hash2(seed, k) > 0.5 ? '#C99AF0' : '#F7A8D0'); px(ctx, vx, y0 + k, '#FFF2C8'); }
  }
}

/** Columna de piedra con capitel, basa, sillares y enredaderas. */
export function pillar(ctx: Ctx, x: number, w: number, y0: number, y1: number, seed: number) {
  rect(ctx, x, y0, w, y1 - y0, STONE.dk);
  rect(ctx, x + 1, y0, w - 3, y1 - y0, '#8676B0');
  rect(ctx, x + 1, y0, 2, y1 - y0, STONE.lt);
  rect(ctx, x + w - 2, y0, 2, y1 - y0, STONE.dd);
  for (let y = y0 + 6; y < y1; y += 8) {
    rect(ctx, x, y, w, 1, STONE.dd);
    rect(ctx, x + ((y >> 3) % 2 ? 4 : w - 6), y - 7, 1, 7, STONE.dd);
    rect(ctx, x + 1, y + 1, w - 2, 1, STONE.lt);
  }
  // capitel y basa
  rect(ctx, x - 2, y0, w + 4, 5, STONE.base); rect(ctx, x - 2, y0, w + 4, 1, STONE.hi); rect(ctx, x - 2, y0 + 4, w + 4, 1, STONE.dd);
  rect(ctx, x - 2, y1 - 6, w + 4, 6, STONE.base); rect(ctx, x - 2, y1 - 6, w + 4, 1, STONE.hi); rect(ctx, x - 2, y1 - 1, w + 4, 1, STONE.dd);
  vine(ctx, x + 3, y0 + 2, Math.round((y1 - y0) * 0.55), seed);
  vine(ctx, x + w - 4, y0 + Math.round((y1 - y0) * 0.3), Math.round((y1 - y0) * 0.4), seed + 3);
}

export function lantern(ctx: Ctx, x: number, y: number, lit = true) {
  rect(ctx, x + 2, y - 6, 1, 6, '#2A1E48');
  rect(ctx, x, y, 5, 1, '#2A1E48'); rect(ctx, x - 1, y + 1, 7, 1, '#B8792A');
  rect(ctx, x, y + 2, 5, 6, '#2A1E48'); rect(ctx, x + 1, y + 3, 3, 4, lit ? PAL.amber : '#4A4458');
  if (lit) { px(ctx, x + 1, y + 3, '#FFF6D8'); ctx.globalAlpha = 0.22; disc(ctx, x + 2, y + 5, 10, PAL.gold); ctx.globalAlpha = 1; }
  rect(ctx, x - 1, y + 8, 7, 1, '#B8792A');
}

/** Estandarte violeta con emblema de gema. */
export function hangingBanner(ctx: Ctx, x: number, y: number, w: number, h: number) {
  rect(ctx, x - 1, y - 1, w + 2, 2, '#B8792A');
  rect(ctx, x, y + 1, w, h, ROOF.base); rect(ctx, x, y + 1, 2, h, ROOF.lt); rect(ctx, x + w - 2, y + 1, 2, h, ROOF.dk);
  poly(ctx, [[x, y + h], [x + w / 2, y + h + 5], [x + w, y + h]], ROOF.base);
  rect(ctx, x + 1, y + 3, w - 2, 1, '#F1B54A');
  const cx = x + w / 2, cy = y + h / 2 + 2;
  poly(ctx, [[cx, cy - 4], [cx + 3, cy], [cx, cy + 4], [cx - 3, cy]], '#F1B54A');
  poly(ctx, [[cx, cy - 2], [cx + 1.5, cy], [cx, cy + 2], [cx - 1.5, cy]], PAL.cyan);
}

/** Pedestal con cristal cian luminoso. */
export function crystalPedestal(ctx: Ctx, x: number, base: number, t = 0) {
  ctx.globalAlpha = 0.18 + 0.06 * Math.sin(t * 3);
  disc(ctx, x + 5, base - 22, 11, PAL.cyan);
  ctx.globalAlpha = 1;
  rect(ctx, x, base - 14, 11, 14, STONE.base); rect(ctx, x, base - 14, 2, 14, STONE.lt); rect(ctx, x + 9, base - 14, 2, 14, STONE.dk);
  rect(ctx, x - 2, base - 16, 15, 3, STONE.lt); rect(ctx, x - 2, base - 14, 15, 1, STONE.dd);
  rect(ctx, x - 1, base - 3, 13, 3, STONE.dk);
  poly(ctx, [[x + 5, base - 28], [x + 9, base - 21], [x + 5, base - 16], [x + 1, base - 21]], '#4DDDE0');
  poly(ctx, [[x + 5, base - 28], [x + 5, base - 16], [x + 1, base - 21]], '#BFF7F8');
  px(ctx, x + 4, base - 24, '#FFFFFF');
}

/** Suelo de losas con juntas y matas de hierba con flores. */
export function flagstones(ctx: Ctx, x0: number, y0: number, w: number, h: number) {
  rect(ctx, x0, y0, w, h, '#4A3E70');
  for (let j = 0; j * 7 < h; j++) for (let i = -1; i * 14 < w; i++) {
    const x = x0 + i * 14 + (j % 2) * 7, y = y0 + j * 7;
    rect(ctx, x + 1, y + 1, 12, 5, hash2(i, j) > 0.5 ? '#5A4C84' : '#52467A');
    rect(ctx, x + 1, y + 1, 12, 1, '#6E5E9A');
  }
}

export function flowerBush(ctx: Ctx, x: number, y: number, r: number, seed: number) {
  disc(ctx, x, y, r, '#2C5E3D');
  disc(ctx, x - 1, y - 1, r - 1, '#3F8A4E');
  for (let i = 0; i < r; i++) {
    const fx = x + Math.round((hash2(i, seed) - 0.5) * r * 1.6), fy = y + Math.round((hash2(seed, i) - 0.6) * r);
    rect(ctx, fx, fy, 2, 2, hash2(i + 3, seed) > 0.5 ? '#C99AF0' : '#F7A8D0');
    px(ctx, fx, fy, '#FFF2C8');
  }
}

/** Ráfaga de destellos (máx. 3) alrededor de un punto. */
export function sparkles(ctx: Ctx, cx: number, cy: number, t: number, r = 18) {
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.7 + i / 3) % 1;
    const a = i * 2.1 + Math.floor(t * 0.7 + i / 3) * 1.3;
    const x = Math.round(cx + Math.cos(a) * r * (0.5 + ph * 0.5)), y = Math.round(cy + Math.sin(a) * r * 0.6 - ph * 6);
    const s = ph < 0.5 ? 1 : 2;
    ctx.globalAlpha = 1 - Math.abs(ph - 0.5) * 1.6;
    rect(ctx, x - s, y, s * 2 + 1, 1, '#FFFFFF');
    rect(ctx, x, y - s, 1, s * 2 + 1, '#FFFFFF');
  }
  ctx.globalAlpha = 1;
}

/** Castillo lejano en miniatura (para el marco superior de las pantallas). */
export function miniCastle(ctx: Ctx, cx: number, base: number) {
  tower(ctx, cx - 14, base, 6, base - 16, 7, [[2, base - 12]], '#4DDDE0');
  tower(ctx, cx + 9, base, 6, base - 14, 7, [[2, base - 10]]);
  rect(ctx, cx - 10, base - 12, 20, 12, STONE.base); rect(ctx, cx - 10, base - 12, 1, 12, STONE.lt); rect(ctx, cx + 8, base - 12, 2, 12, STONE.dk);
  for (let i = -10; i < 10; i += 3) rect(ctx, cx + i, base - 14, 2, 2, STONE.base);
  tower(ctx, cx - 3, base, 7, base - 24, 10, [[2, base - 20], [2, base - 9]]);
}
