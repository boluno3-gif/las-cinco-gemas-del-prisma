// Escenarios de Valcreo (capítulo 11). Cada escena tiene al menos tres planos y
// dos estados: con Bruma (desaturada, niebla gris) y restaurada (color completo).
import { PAL, rect, px, disc, poly, skyBands, shade, hash2, makeCanvas } from './pixel';
import { drawHeroHD, heroShadow, drawLumi, drawGrisvald, drawGuardian, drawVillager, drawPrism, drawGem, type HeroLook } from './sprites';
import { castle, island, waterfall, cloud, roundTree, pine, pillar, vine, lantern, hangingBanner, crystalPedestal, flagstones, flowerBush, sparkles, miniCastle } from './decor';
import type { GemId } from '../content/story';

type Ctx = CanvasRenderingContext2D;
export type SceneKey = 'village' | 'river' | 'forest' | 'castle' | 'tower' | 'summit' | 'academy' | 'hall';

export const SCENE_W = 246;
export const SCENE_H = 180;

export interface SceneState {
  hero?: HeroLook;
  heroPose?: 'idle' | 'cheer' | 'use';
  restored?: boolean;     // el obstáculo ha cambiado
  t?: number;             // tiempo en segundos para animaciones suaves
  reducedMotion?: boolean;
  gemVisible?: GemId | null;
  showLumi?: boolean;
  grisvaldRestored?: boolean;
}

function mountains(ctx: Ctx, w: number, base: number, color: string, seed: number, amp: number) {
  ctx.fillStyle = color;
  for (let x = 0; x < w; x++) {
    const h = Math.round(amp * (0.5 + 0.5 * Math.sin(x * 0.045 + seed) * Math.cos(x * 0.021 + seed * 2)) + amp * 0.3 * hash2(Math.floor(x / 6), seed));
    ctx.fillRect(x, base - h, 1, h + 200);
  }
}

function clouds(ctx: Ctx, w: number, y: number, color: string, t: number, seed: number) {
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 61 + seed * 37 + t * 3) % (w + 60)) - 30;
    disc(ctx, cx, y + (i % 2) * 8, 7, color);
    disc(ctx, cx + 9, y + (i % 2) * 8 - 2, 9, color);
    disc(ctx, cx + 19, y + (i % 2) * 8, 6, color);
  }
}

function tree(ctx: Ctx, x: number, y: number, s: number, leaf = PAL.leaf) {
  rect(ctx, x - 2 * s, y - 10 * s, 4 * s, 10 * s, PAL.woodDark);
  disc(ctx, x, y - 16 * s, 9 * s, shade(leaf, -0.25));
  disc(ctx, x - 4 * s, y - 14 * s, 6 * s, leaf);
  disc(ctx, x + 3 * s, y - 19 * s, 6 * s, shade(leaf, 0.15));
}

function grassGround(ctx: Ctx, y: number, w: number, h: number) {
  rect(ctx, 0, y, w, h, PAL.grass);
  rect(ctx, 0, y, w, 2, PAL.grassLight);
  for (let x = 0; x < w; x += 3) if (hash2(x, y) > 0.6) rect(ctx, x, y + 3 + Math.floor(hash2(x, 7) * (h - 4)), 1, 2, PAL.grassDark);
  for (let x = 4; x < w; x += 17) if (hash2(x, 3) > 0.5) { rect(ctx, x, y + 4, 2, 2, '#F7A8D0'); rect(ctx, x + 6, y + 9, 2, 2, '#C9B0FF'); }
}

function house(ctx: Ctx, x: number, y: number, w: number, h: number, roof: string) {
  rect(ctx, x, y - h, w, h, '#E9D7B4');
  for (let i = 0; i < w; i += 6) rect(ctx, x + i, y - h, 1, h, '#8A5A3A');
  rect(ctx, x, y - h, w, 1, '#8A5A3A'); rect(ctx, x, y - Math.round(h / 2), w, 1, '#8A5A3A');
  poly(ctx, [[x - 3, y - h], [x + w / 2, y - h - 12], [x + w + 3, y - h]], roof);
  rect(ctx, x + w / 2 - 3, y - 9, 6, 9, '#5C3A26');
  rect(ctx, x + 3, y - h + 4, 4, 4, '#3A2E50'); rect(ctx, x + w - 7, y - h + 4, 4, 4, '#3A2E50');
}

function castleSilhouette(ctx: Ctx, cx: number, base: number, s: number, col: string, roof: string) {
  rect(ctx, cx - 20 * s, base - 22 * s, 40 * s, 22 * s, col);
  for (const dx of [-20, -8, 8, 18]) { rect(ctx, (cx + dx * s), base - 34 * s, 6 * s, 34 * s, col); poly(ctx, [[cx + (dx - 1) * s, base - 34 * s], [cx + (dx + 3) * s, base - 44 * s], [cx + (dx + 7) * s, base - 34 * s]], roof); }
  rect(ctx, cx - 3 * s, base - 10 * s, 6 * s, 10 * s, shade(col, -0.4));
  for (let i = -16; i < 18; i += 8) rect(ctx, cx + i * s, base - 18 * s, 2 * s, 3 * s, PAL.amber);
}

/** Dibuja la escena base en color completo. */
export function drawSceneBase(ctx: Ctx, key: SceneKey, st: SceneState = {}) {
  const W = SCENE_W, H = SCENE_H, t = st.reducedMotion ? 0 : (st.t ?? 0);
  ctx.imageSmoothingEnabled = false;
  switch (key) {
    case 'village': {
      skyBands(ctx, W, 110, [PAL.sky1, '#3E2A7A', PAL.sky2, '#8A4FB0', PAL.sky3]);
      clouds(ctx, W, 20, '#C9A6E8', t, 1);
      mountains(ctx, W, 100, '#4A3A82', 1, 30);
      castleSilhouette(ctx, 200, 92, 0.6, '#3A2E6A', '#2A1F55');
      grassGround(ctx, 128, W, 52);
      // muralla con la puerta de la aldea
      rect(ctx, 0, 96, 92, 34, PAL.stone);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 12; i++) rect(ctx, i * 8 + (j % 2) * 4, 97 + j * 8, 7, 1, PAL.stoneDark);
      rect(ctx, 30, 104, 26, 26, st.restored ? '#3A2E50' : '#5C3A26');
      if (!st.restored) { rect(ctx, 30, 104, 26, 2, PAL.outline); rect(ctx, 42, 104, 2, 26, PAL.outline); disc(ctx, 49, 118, 2, PAL.gold); }
      house(ctx, 110, 130, 30, 22, '#B5462E'); house(ctx, 160, 130, 26, 18, '#5C6AB0'); house(ctx, 205, 132, 30, 24, '#8A4E8E');
      // fuente de la plaza
      rect(ctx, 140, 140, 24, 8, PAL.stoneLight); rect(ctx, 150, 128, 4, 12, PAL.stone); disc(ctx, 152, 127, 3, PAL.waterLight);
      if (st.restored) { drawVillager(ctx, 0, 116, 132, 1, true); drawVillager(ctx, 1, 172, 134, 1, true); drawVillager(ctx, 2, 214, 136, 1, true); }
      drawGrisvald(ctx, 214, 52, 0.7, false, true);
      break;
    }
    case 'river': {
      skyBands(ctx, W, 100, ['#2E2468', '#46358A', '#6A4AA8', '#9C6AC0', '#E4A0A8']);
      clouds(ctx, W, 18, '#D9B8EE', t, 2);
      mountains(ctx, W, 92, '#5A4A92', 3, 26);
      mountains(ctx, W, 104, '#3E5A6E', 5, 14);
      grassGround(ctx, 112, 90, 68);
      grassGround(ctx, 112, 0, 0);
      rect(ctx, 156, 104, 90, 76, PAL.grass); rect(ctx, 156, 104, 90, 2, PAL.grassLight);
      // río
      rect(ctx, 90, 120, 66, 60, PAL.water);
      for (let i = 0; i < 14; i++) { const wx = 92 + ((i * 23 + Math.floor(t * 12)) % 62); rect(ctx, wx, 126 + (i * 7) % 50, 6, 1, PAL.waterLight); }
      // puente hundido o restaurado
      if (st.restored) { rect(ctx, 86, 114, 74, 5, PAL.wood); rect(ctx, 86, 113, 74, 1, shade(PAL.wood, 0.3)); rect(ctx, 110, 119, 5, 30, PAL.stone); rect(ctx, 132, 119, 5, 30, PAL.stone); }
      else { poly(ctx, [[86, 114], [112, 114], [120, 132], [108, 134]], PAL.woodDark); poly(ctx, [[160, 108], [136, 112], [128, 130], [140, 132]], PAL.woodDark); }
      for (const [rx, ry] of [[100, 150], [140, 160], [120, 140]]) { disc(ctx, rx, ry, 4, PAL.stoneDark); disc(ctx, rx - 1, ry - 1, 2, PAL.stone); }
      tree(ctx, 20, 116, 1.2); tree(ctx, 60, 114, 0.9, '#4F9A60'); tree(ctx, 230, 106, 1.1);
      drawGrisvald(ctx, 196, 60, 0.6, false, true);
      break;
    }
    case 'forest': {
      skyBands(ctx, W, 140, ['#14263A', '#1B3448', '#22465A', '#2C5A66', '#3A6E6E']);
      // troncos lejanos (plano 1)
      for (let i = 0; i < 11; i++) { const x = i * 23 + Math.round(hash2(i, 4) * 8); rect(ctx, x, 0, 4 + (i % 2) * 2, 140, '#2A4A56'); rect(ctx, x, 0, 1, 140, '#3A6268'); }
      for (let i = 0; i < 12; i++) disc(ctx, i * 22 + 6, 4 + (i % 3) * 4, 16, i % 2 ? '#1E4A40' : '#24564A');
      // haces de luz
      ctx.globalAlpha = 0.13;
      poly(ctx, [[104, 0], [124, 0], [150, 140], [116, 140]], '#CFFAF0');
      poly(ctx, [[150, 0], [160, 0], [186, 130], [170, 130]], '#CFFAF0');
      ctx.globalAlpha = 1;
      // cascada al fondo con roca y poza
      poly(ctx, [[86, 74], [112, 66], [112, 132], [80, 132]], '#3E5A5E'); poly(ctx, [[124, 66], [150, 72], [156, 132], [124, 132]], '#34504F');
      rect(ctx, 86, 74, 26, 1, '#5E7E7A'); rect(ctx, 124, 66, 26, 1, '#5E7E7A');
      for (const [mx, my] of [[90, 76], [100, 72], [132, 70], [142, 76]] as const) rect(ctx, mx, my - 2, 8, 3, '#3F8A4E');
      waterfall(ctx, 112, 66, 128, 12, t);
      rect(ctx, 96, 128, 46, 8, '#4AA8C8'); rect(ctx, 96, 128, 46, 1, '#BFEFFF');
      // troncos intermedios con musgo (plano 2)
      for (const [x, w] of [[40, 10], [70, 8], [168, 9], [200, 11]] as const) {
        rect(ctx, x, 0, w, 140, '#4A3A3A'); rect(ctx, x, 0, 2, 140, '#6A5048'); rect(ctx, x + w - 2, 0, 2, 140, '#2E2428');
        for (let y = 20; y < 136; y += 23) rect(ctx, x, y + (x % 7), w, 3, '#3F8A4E'), rect(ctx, x + 1, y + (x % 7), w - 3, 1, '#7CC46F');
      }
      // copa cercana
      for (let i = 0; i < 9; i++) { disc(ctx, i * 30, -4, 20, '#2C5E3D'); disc(ctx, i * 30 - 6, -8, 12, '#3F8A4E'); }
      // suelo con musgo, helechos, setas y flores (plano 3)
      grassGround(ctx, 136, W, 44);
      for (const [rx, ry] of [[30, 150], [140, 160], [226, 146]] as const) { disc(ctx, rx, ry, 6, PAL.stoneDark); disc(ctx, rx - 1, ry - 1, 4, PAL.stone); rect(ctx, rx - 5, ry - 6, 8, 2, PAL.grass); }
      for (const [fx, fy] of [[56, 140], [80, 150], [210, 156], [12, 160]] as const) { for (let k = 0; k < 4; k++) poly(ctx, [[fx, fy], [fx - 6 + k * 4, fy - 8], [fx - 4 + k * 4, fy - 7]], k % 2 ? '#3F8A4E' : '#5BAA5E'); }
      for (const [mx, my] of [[66, 160], [160, 150], [118, 170]] as const) { rect(ctx, mx, my, 1, 3, PAL.paper); rect(ctx, mx - 2, my - 2, 5, 2, '#E0475B'); px(ctx, mx - 1, my - 2, PAL.white); }
      // ruinas y pedestal de la gema
      rect(ctx, 150, 110, 10, 26, PAL.stoneDark); rect(ctx, 150, 110, 2, 26, PAL.stone); rect(ctx, 210, 104, 10, 32, PAL.stoneDark); rect(ctx, 210, 104, 2, 32, PAL.stone);
      rect(ctx, 146, 106, 78, 6, PAL.stone); rect(ctx, 146, 106, 78, 1, PAL.stoneLight); rect(ctx, 150, 104, 20, 3, PAL.grass);
      vine(ctx, 214, 108, 20, 3);
      rect(ctx, 176, 124, 16, 14, PAL.stone); rect(ctx, 174, 122, 20, 3, PAL.stoneLight);
      // troncos cercanos en los bordes
      rect(ctx, 0, 0, 12, 180, '#2E2428'); rect(ctx, 8, 0, 4, 180, '#4A3A3A'); rect(ctx, 236, 0, 10, 180, '#2E2428'); rect(ctx, 236, 0, 3, 180, '#4A3A3A');
      for (let y = 30; y < 170; y += 37) { rect(ctx, 0, y, 12, 4, '#3F8A4E'); rect(ctx, 236, y + 12, 10, 4, '#3F8A4E'); }
      flowerBush(ctx, 18, 176, 7, 2); flowerBush(ctx, 232, 178, 8, 5);
      drawGuardian(ctx, 92, 96, 1, !!st.restored);
      if (st.restored) for (let i = 0; i < 4; i++) rect(ctx, 100 + i * 9, 92 - (i % 2) * 3, 2, 2, '#F7A8D0');
      drawGrisvald(ctx, 40, 70, 0.5, false, true);
      break;
    }
    case 'castle': {
      rect(ctx, 0, 0, W, H, '#2A2248');
      // arcos y vitrales
      for (let i = 0; i < 4; i++) {
        const ax = 14 + i * 60;
        rect(ctx, ax, 20, 44, 100, '#3A2E5E');
        disc(ctx, ax + 22, 22, 22, '#3A2E5E');
        rect(ctx, ax + 12, 30, 20, 40, st.restored ? '#6A8AD8' : '#4A4870');
        if (st.restored) { rect(ctx, ax + 12, 30, 10, 20, '#C05A9A'); rect(ctx, ax + 22, 50, 10, 20, PAL.gold); }
        rect(ctx, ax + 21, 30, 2, 40, PAL.outline);
      }
      // suelo de baldosas
      for (let j = 0; j < 6; j++) for (let i = 0; i < 16; i++) rect(ctx, i * 16 + (j % 2) * 8, 132 + j * 8, 15, 7, (i + j) % 2 ? '#4A3E70' : '#3E3462');
      // trono con la gema
      rect(ctx, 108, 70, 30, 62, '#6B3FA0'); rect(ctx, 104, 100, 38, 32, '#4A2A78'); rect(ctx, 108, 66, 30, 6, PAL.gold);
      // estandartes y lámparas
      for (const bx of [70, 166]) { rect(ctx, bx, 30, 14, 40, st.restored ? '#6B3FA0' : '#7C7890'); poly(ctx, [[bx, 70], [bx + 7, 78], [bx + 14, 70]], st.restored ? '#6B3FA0' : '#7C7890'); disc(ctx, bx + 7, 46, 3, st.restored ? PAL.gold : '#9C98A8'); }
      for (const lx of [40, 206]) { rect(ctx, lx, 70, 8, 12, PAL.outline); rect(ctx, lx + 1, 72, 6, 8, st.restored ? PAL.amber : '#4A4458'); if (st.restored) { ctx.globalAlpha = 0.25; disc(ctx, lx + 4, 76, 14, PAL.gold); ctx.globalAlpha = 1; } }
      drawVillager(ctx, 0, 30, 132, 1, !!st.restored, true); drawVillager(ctx, 1, 190, 132, 1, !!st.restored, true);
      drawGrisvald(ctx, 226, 56, 0.5, false, true);
      break;
    }
    case 'tower': {
      skyBands(ctx, W, H, ['#120E2E', '#1E1748', '#2E2268', '#4A3290', '#7A4AB0']);
      for (let i = 0; i < 30; i++) rect(ctx, Math.floor(hash2(i, 1) * W), Math.floor(hash2(i, 2) * 90), 1, 1, PAL.light);
      // torre con escalera exterior
      rect(ctx, 150, 30, 70, 150, PAL.stoneDark);
      for (let j = 0; j < 18; j++) for (let i = 0; i < 5; i++) rect(ctx, 150 + i * 14 + (j % 2) * 7, 30 + j * 8, 13, 1, '#4A4460');
      for (let k = 0; k < 8; k++) rect(ctx, 140 - k * 2 + (k % 2) * 76, 170 - k * 16, 16, 4, PAL.stone);
      // portal
      disc(ctx, 185, 70, 22, PAL.stone); disc(ctx, 185, 70, 17, st.restored ? '#7FB6F2' : '#2A2440');
      if (st.restored) { disc(ctx, 185, 70, 11, '#BFF7F8'); disc(ctx, 185, 70, 5, PAL.white); }
      rect(ctx, 0, 160, 140, 20, PAL.stone); rect(ctx, 0, 160, 140, 2, PAL.stoneLight);
      drawGrisvald(ctx, 226, 10, 0.5, false, true);
      break;
    }
    case 'summit': {
      // salón ceremonial abierto al cielo en lo alto de la torre
      skyBands(ctx, W, H, ['#0E0A26', '#1A1444', '#2C2066', '#4A2E86', st.grisvaldRestored ? '#E08A9A' : '#5A3A8A']);
      for (let i = 0; i < 40; i++) rect(ctx, Math.floor(hash2(i, 5) * W), Math.floor(hash2(i, 6) * 100), 1, 1, PAL.light);
      if (st.grisvaldRestored) { cloud(ctx, 20, 110, 60, ['#B07AC8', '#E2B6E6', '#FFF0FA']); cloud(ctx, 170, 104, 60, ['#B07AC8', '#E2B6E6', '#FFF0FA']); }
      // arcada con columnas y estandartes
      rect(ctx, 0, 0, W, 10, '#3A2E5E'); rect(ctx, 0, 10, W, 2, '#6E5E9A');
      for (const ax of [0, 62, 124, 186, 248]) {
        rect(ctx, ax - 5, 0, 10, 140, '#6E5E9A'); rect(ctx, ax - 5, 0, 3, 140, '#9786C2'); rect(ctx, ax + 3, 0, 2, 140, '#4C4078');
        rect(ctx, ax - 7, 128, 14, 12, '#9786C2'); rect(ctx, ax - 7, 128, 14, 1, '#D6CBEE');
      }
      for (const ax of [31, 93, 155, 217]) { ctx.fillStyle = '#3A2E5E'; ctx.beginPath(); ctx.arc(ax, 12, 26, 0, Math.PI); ctx.fill(); }
      hangingBanner(ctx, 26, 30, 10, 34); hangingBanner(ctx, 210, 30, 10, 34);
      vine(ctx, 60, 10, 40, 4); vine(ctx, 188, 10, 50, 9);
      flagstones(ctx, 0, 140, W, 40);
      rect(ctx, 86, 140, 74, 40, '#5C3394'); rect(ctx, 88, 140, 70, 40, '#6B3FA0'); rect(ctx, 90, 140, 2, 40, PAL.gold); rect(ctx, 154, 140, 2, 40, PAL.gold);
      crystalPedestal(ctx, 40, 140, t); crystalPedestal(ctx, 196, 140, t);
      // pedestal tallado del Prisma
      rect(ctx, 104, 108, 38, 6, PAL.stoneLight); rect(ctx, 104, 108, 38, 1, '#D6CBEE');
      rect(ctx, 108, 114, 30, 22, '#6E5E9A'); rect(ctx, 108, 114, 3, 22, '#9786C2'); rect(ctx, 135, 114, 3, 22, '#4C4078');
      rect(ctx, 112, 118, 22, 13, '#5C3394'); rect(ctx, 112, 118, 22, 1, PAL.gold); poly(ctx, [[123, 120], [127, 124], [123, 128], [119, 124]], PAL.gold);
      rect(ctx, 104, 136, 38, 4, '#9786C2');
      drawPrism(ctx, 123, 88, 14, st.restored ? 'shining' : 'broken', t);
      if (!st.restored) {
        ctx.globalAlpha = 0.55;
        for (let i = 0; i < 7; i++) disc(ctx, 123 + Math.cos(i + t) * 24, 110 + Math.sin(i * 1.7 + t) * 10, 12, '#2A2440');
        ctx.globalAlpha = 1;
      }
      drawGrisvald(ctx, 196, 104, 1, !!st.grisvaldRestored);
      break;
    }
    case 'academy': {
      skyBands(ctx, W, H, ['#24185A', '#33227A', '#4A2E92', '#6A3FA8', '#8E55B8', '#B86EC0', '#E08EB0']);
      for (let i = 0; i < 18; i++) px(ctx, Math.floor(hash2(i, 11) * W), Math.floor(hash2(i, 12) * 50), PAL.light);
      cloud(ctx, ((t * 2) % (W + 80)) - 60, 70, 50); cloud(ctx, ((t * 1.5 + 150) % (W + 80)) - 60, 54, 40);
      mountains(ctx, W, 158, '#6A4A9A', 2, 22);
      island(ctx, 22, 96, 14, 16, 3); roundTree(ctx, 20, 96, 5);
      island(ctx, 226, 84, 13, 14, 7); pine(ctx, 224, 84, 14, '#2C5E3D');
      island(ctx, 123, 150, 70, 26, 5);
      castle(ctx, 123, 150);
      waterfall(ctx, 68, 152, 180, 5, t); waterfall(ctx, 176, 154, 180, 4, t);
      for (let i = 0; i < 6; i++) cloud(ctx, i * 46 - 10, 178, 44, ['#B07AC8', '#E2B6E6', '#FFF0FA']);
      drawPrism(ctx, 123, 16, 9, 'broken', t);
      break;
    }
    case 'hall': {
      rect(ctx, 0, 0, W, H, '#231B40');
      for (let y = 4; y < 140; y += 8) for (let x = ((y >> 3) % 2) * 8; x < W; x += 16) rect(ctx, x, y, 15, 1, '#2C2350');
      for (let i = 0; i < 4; i++) {
        const ax = 8 + i * 62;
        rect(ctx, ax, 14, 48, 126, '#2E2552'); disc(ctx, ax + 24, 18, 24, '#2E2552');
        // vitral con los colores de las cinco gemas
        rect(ctx, ax + 12, 24, 24, 56, '#1A1230'); disc(ctx, ax + 24, 26, 12, '#1A1230');
        const cols = [PAL.gemSapphire, PAL.gemRuby, PAL.gemAmber, PAL.gemEmerald, PAL.gemTurquoise, '#8A4FB0'];
        for (let j = 0; j < 6; j++) for (let k = 0; k < 2; k++) rect(ctx, ax + 13 + k * 11, 26 + j * 9, 10, 8, shade(cols[(i + j + k) % 6], -0.05));
        disc(ctx, ax + 24, 26, 10, '#7A9AE8'); disc(ctx, ax + 24, 26, 4, PAL.amber);
        rect(ctx, ax + 23, 24, 2, 56, '#1A1230'); rect(ctx, ax + 12, 52, 24, 1, '#1A1230');
        ctx.globalAlpha = 0.12; poly(ctx, [[ax + 12, 80], [ax + 36, 80], [ax + 46, 140], [ax + 6, 140]], '#BFF7F8'); ctx.globalAlpha = 1;
        // columnas entre arcos
        rect(ctx, ax - 6, 10, 6, 130, '#4C4078'); rect(ctx, ax - 6, 10, 2, 130, '#6E5E9A');
      }
      // estanterías con libros
      for (const bx of [14, 196]) {
        rect(ctx, bx, 92, 36, 48, '#5C3A26'); rect(ctx, bx + 2, 94, 32, 44, '#3A2418');
        for (let r = 0; r < 3; r++) { rect(ctx, bx + 2, 106 + r * 14, 32, 2, '#8A5A3A'); for (let k = 0; k < 8; k++) rect(ctx, bx + 3 + k * 4, 96 + r * 14, 3, 10 - (k % 3), [PAL.gemRuby, PAL.gemSapphire, PAL.gemEmerald, PAL.amber, '#8A4FB0'][(k + r) % 5]); }
      }
      for (const bx of [62, 174]) hangingBanner(ctx, bx, 40, 10, 34);
      for (const lx of [56, 186]) lantern(ctx, lx, 86, true);
      vine(ctx, 4, 0, 60, 2); vine(ctx, 240, 0, 70, 6);
      // suelo y alfombra
      flagstones(ctx, 0, 140, W, 40);
      rect(ctx, 88, 140, 70, 40, '#5C3394'); rect(ctx, 90, 140, 66, 40, '#6B3FA0'); rect(ctx, 92, 140, 2, 40, PAL.gold); rect(ctx, 152, 140, 2, 40, PAL.gold);
      break;
    }
  }
  if (st.hero && key !== 'academy' && key !== 'hall') {
    const hx = key === 'summit' ? 60 : key === 'tower' ? 40 : key === 'castle' ? 66 : 18;
    const hy = key === 'river' ? 90 : key === 'forest' ? 112 : key === 'castle' ? 110 : key === 'tower' ? 136 : key === 'summit' ? 116 : 110;
    const bob = st.reducedMotion ? 0 : Math.round(Math.sin(t * 4) * 0.6);
    heroShadow(ctx, hx - 6, hy - 18);
    drawHeroHD(ctx, st.hero, hx - 6, hy - 18 + bob, 1, st.heroPose ?? 'idle');
    if (st.showLumi !== false) drawLumi(ctx, hx + 28, hy - 16, st.reducedMotion ? 0 : t, 'curiosa');
  }
  if (st.gemVisible) {
    const pos: Record<string, [number, number]> = { village: [152, 120], river: [210, 96], forest: [184, 116], castle: [123, 62], tower: [185, 70] };
    const p = pos[key];
    if (p) drawGem(ctx, st.gemVisible, p[0], p[1] + (st.reducedMotion ? 0 : Math.round(Math.sin(t * 3) * 1.5)), 5);
  }
}

/** Escena compuesta con Bruma (0 = restaurada, 1 = con Bruma). */
export function renderScene(target: HTMLCanvasElement, key: SceneKey, mist: number, st: SceneState = {}) {
  const ctx = target.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const base = sceneBuffer();
  const bctx = base.getContext('2d')!;
  bctx.clearRect(0, 0, SCENE_W, SCENE_H);
  drawSceneBase(bctx, key, st);
  ctx.save();
  ctx.clearRect(0, 0, target.width, target.height);
  const sx = target.width / SCENE_W, sy = target.height / SCENE_H;
  ctx.scale(sx, sy);
  if (mist > 0) ctx.filter = `grayscale(${(mist * 0.85).toFixed(2)}) brightness(${(1 - mist * 0.12).toFixed(2)})`;
  ctx.drawImage(base, 0, 0);
  ctx.filter = 'none';
  if (mist > 0) {
    const t = st.reducedMotion ? 0 : (st.t ?? 0);
    ctx.globalAlpha = 0.45 * mist;
    for (let i = 0; i < 9; i++) disc(ctx, ((i * 37 + t * 4) % (SCENE_W + 40)) - 20, SCENE_H - 18 - (i % 3) * 10, 18 + (i % 4) * 4, PAL.mist);
    ctx.globalAlpha = 0.18 * mist;
    rect(ctx, 0, 0, SCENE_W, SCENE_H, PAL.mist);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

let _buf: HTMLCanvasElement | null = null;
function sceneBuffer() { return _buf ?? (_buf = makeCanvas(SCENE_W, SCENE_H)); }

// ───────────────────── Composiciones verticales (270×480 px de arte) ─────────────────────
export const TALL_W = 270;
export const TALL_H = 480;

interface AttractCache { sky: HTMLCanvasElement; mid: HTMLCanvasElement; front: HTMLCanvasElement; windows: [number, number][] }
let attractCache: AttractCache | null = null;

function attractLayers(): AttractCache {
  if (attractCache) return attractCache;
  const sky = makeCanvas(TALL_W, TALL_H), mid = makeCanvas(TALL_W, TALL_H), front = makeCanvas(TALL_W, TALL_H);
  // Cielo del atardecer con estrellas y halo cálido.
  const s = sky.getContext('2d')!;
  skyBands(s, TALL_W, 310, ['#1E1450', '#2A1C66', '#3A2580', '#4E2E96', '#6A3FA8', '#8E55B8', '#B86EC0', '#E08EB0', '#F2A88E']);
  rect(s, 0, 310, TALL_W, 170, '#2A2248');
  for (let i = 0; i < 34; i++) { const x = Math.floor(hash2(i, 21) * TALL_W), y = Math.floor(hash2(i, 22) * 110); px(s, x, y, i % 5 ? '#D4C7EE' : '#FFFFFF'); }
  s.globalAlpha = 0.16; disc(s, 135, 262, 60, '#FFD481'); s.globalAlpha = 1;
  // Plano medio: montañas, islas, castillo.
  const m = mid.getContext('2d')!;
  mountains(m, TALL_W, 270, '#7A55A8', 4, 26);
  mountains(m, TALL_W, 284, '#5E4290', 8, 18);
  island(m, 34, 186, 20, 24, 2); roundTree(m, 30, 186, 6); roundTree(m, 44, 186, 4, '#4F9A60');
  island(m, 240, 168, 18, 22, 6); pine(m, 234, 168, 18, '#2C5E3D'); pine(m, 246, 168, 13, '#356E47');
  island(m, 135, 234, 86, 48, 9);
  const windows = castle(m, 135, 234);
  roundTree(m, 60, 234, 6); roundTree(m, 212, 234, 5, '#4F9A60'); pine(m, 72, 234, 14, '#2C5E3D'); pine(m, 200, 234, 12, '#356E47');
  // Plano cercano: mar de nubes, terraza, pedestal, columnas.
  const f = front.getContext('2d')!;
  for (let i = 0; i < 8; i++) cloud(f, i * 38 - 16, 300 + (i % 2) * 3, 46, ['#9A6AB8', '#D6A6DE', '#FFEAF6']);
  rect(f, 0, 312, TALL_W, 168, '#3A2E5E');
  flagstones(f, 0, 330, TALL_W, 150);
  // seto con flores
  for (let i = 0; i < 12; i++) flowerBush(f, 6 + i * 24, 318 + (i % 2) * 2, 9, i);
  // escalinata
  for (let k = 0; k < 4; k++) { rect(f, 96 - k * 6, 344 + k * 6, 78 + k * 12, 6, '#6E5E9A'); rect(f, 96 - k * 6, 344 + k * 6, 78 + k * 12, 1, '#B8A9DC'); }
  // pedestal tallado del Prisma
  rect(f, 112, 318, 46, 6, '#B8A9DC'); rect(f, 112, 318, 46, 1, '#D6CBEE'); rect(f, 112, 323, 46, 1, '#4C4078');
  rect(f, 117, 324, 36, 24, '#6E5E9A'); rect(f, 117, 324, 3, 24, '#9786C2'); rect(f, 150, 324, 3, 24, '#4C4078');
  rect(f, 122, 328, 26, 15, '#5C3394'); rect(f, 122, 328, 26, 1, '#F1B54A'); rect(f, 122, 342, 26, 1, '#B8792A');
  poly(f, [[135, 330], [140, 335], [135, 340], [130, 335]], '#F1B54A'); poly(f, [[135, 332], [137, 335], [135, 338], [133, 335]], '#4DDDE0');
  rect(f, 112, 347, 46, 4, '#9786C2'); rect(f, 112, 347, 46, 1, '#D6CBEE');
  // columnas con enredaderas, farol y estandarte
  pillar(f, -2, 16, 26, 480, 1); pillar(f, 256, 16, 20, 480, 4);
  for (let x = 0; x < TALL_W; x += 5) if (hash2(x, 40) > 0.35) { vine(f, x, 0, 4 + Math.floor(hash2(x, 41) * 18), x); }
  lantern(f, 20, 92); lantern(f, 245, 110);
  hangingBanner(f, 16, 130, 11, 28);
  crystalPedestal(f, 16, 372); crystalPedestal(f, 244, 372);
  attractCache = { sky, mid, front, windows };
  return attractCache;
}

/** S00: castillo de la academia en la isla flotante con dos exploradores y el Prisma. */
export function renderAttract(target: HTMLCanvasElement, t: number, reducedMotion: boolean, left: HeroLook, right: HeroLook) {
  const ctx = target.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const L = attractLayers();
  const tt = reducedMotion ? 0 : t;
  ctx.drawImage(L.sky, 0, 0);
  // nubes lentas detrás del castillo
  const drift = (x: number, sp: number) => ((x + tt * sp) % (TALL_W + 120)) - 80;
  cloud(ctx, drift(10, 2), 150, 70); cloud(ctx, drift(190, 1.6), 132, 84); cloud(ctx, drift(100, 2.4), 96, 46, ['#8A6AB8', '#B898E0', '#E8D8FF']);
  ctx.drawImage(L.mid, 0, 0);
  // luces de ventana que titilan
  if (!reducedMotion) L.windows.forEach(([x, y], i) => { if (Math.sin(tt * 1.7 + i * 2.3) > 0.82) { rect(ctx, x, y, 2, 4, '#FFF2C8'); } });
  waterfall(ctx, 74, 236, 300, 6, tt); waterfall(ctx, 194, 238, 298, 5, tt);
  ctx.drawImage(L.front, 0, 0);
  // Prisma flotando sobre el pedestal, con reflejo cian
  const bob = reducedMotion ? 0 : Math.round(Math.sin(tt * 2) * 2);
  drawPrism(ctx, 135, 296 + bob, 15, 'shining', tt);
  if (!reducedMotion) sparkles(ctx, 135, 294, tt, 22);
  // exploradores
  const hb = (ph: number) => (reducedMotion ? 0 : Math.round(Math.sin(tt * 3 + ph)));
  heroShadow(ctx, 26, 268, 2); drawHeroHD(ctx, left, 26, 268 + hb(0), 2, 'use');
  heroShadow(ctx, 188, 268, 2); drawHeroHD(ctx, right, 188, 268 + hb(1.5), 2, 'use', true);
}

let frameCache: HTMLCanvasElement | null = null;

/** Marco común de S01–S06: cielo con castillo lejano arriba, muro de sillería,
 *  columnas con enredaderas, farol, estandarte, cristales y suelo con flores. */
export function renderFrame(target: HTMLCanvasElement) {
  if (!frameCache) {
    frameCache = makeCanvas(TALL_W, TALL_H);
    const c = frameCache.getContext('2d')!;
    skyBands(c, TALL_W, 120, ['#1E1450', '#2E2070', '#46308C', '#6A3FA8', '#9A5CB8']);
    for (let i = 0; i < 20; i++) px(c, Math.floor(hash2(i, 31) * TALL_W), Math.floor(hash2(i, 32) * 50), '#D4C7EE');
    cloud(c, 20, 66, 60); cloud(c, 150, 52, 50); cloud(c, 90, 96, 70, ['#8A6AB8', '#B898E0', '#E8D8FF']);
    mountains(c, TALL_W, 118, '#5E4290', 3, 16);
    island(c, 226, 84, 22, 16, 4); miniCastle(c, 226, 84);
    // muro interior
    rect(c, 0, 112, TALL_W, 368, '#211A3C');
    for (let y = 114; y < 470; y += 9) for (let x = ((y / 9) % 2) * 9 - 9; x < TALL_W; x += 18) { rect(c, x + 1, y + 1, 16, 7, hash2(x, y) > 0.5 ? '#271F46' : '#241C42'); rect(c, x + 1, y + 1, 16, 1, '#2E2552'); }
    // arcos de piedra
    for (const ax of [20, 135, 250]) { disc(c, ax, 150, 44, '#2A2150'); disc(c, ax, 150, 40, '#1C1636'); rect(c, ax - 40, 150, 80, 300, '#1C1636'); }
    c.fillStyle = '#211A3C'; c.fillRect(0, 112, TALL_W, 6);
    for (let x = 0; x < TALL_W; x += 5) if (hash2(x, 50) > 0.45) vine(c, x, 112, 3 + Math.floor(hash2(x, 51) * 14), x + 7);
    pillar(c, -4, 18, 104, 480, 2); pillar(c, 256, 18, 100, 480, 5);
    lantern(c, 16, 170); lantern(c, 248, 150);
    hangingBanner(c, 15, 196, 11, 30); hangingBanner(c, 244, 210, 11, 30);
    flagstones(c, 0, 462, TALL_W, 18);
    crystalPedestal(c, 4, 462); crystalPedestal(c, 254, 462);
    flowerBush(c, 26, 474, 8, 3); flowerBush(c, 244, 476, 8, 8);
  }
  const ctx = target.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(frameCache, 0, 0, target.width, target.height);
}
