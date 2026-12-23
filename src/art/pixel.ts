// Utilidades de pixel art: lienzos de baja resolución escalados con nearest
// neighbor, sprites ASCII con paleta y primitivas enteras.
export const PAL = {
  night: '#0D1028', deep: '#17132E', panel: '#2B2248', violet: '#5C3394', lilac: '#B99CE3',
  light: '#F7F1FF', secondary: '#D4C7EE', paper: '#F4DFB6', paperShadow: '#C89557', ink: '#211533',
  gold: '#F1B54A', cyan: '#4DDDE0', mint: '#87D7AA', amber: '#FFD481', coral: '#F28A9A', mist: '#8A8797',
  gemAmber: '#F3A93B', gemEmerald: '#3FBF7F', gemTurquoise: '#3EC9C9', gemRuby: '#E0475B', gemSapphire: '#4A6FE3',
  outline: '#1A1230', stone: '#8E86A6', stoneDark: '#5E5774', stoneLight: '#B8B0CC', wood: '#8A5A3A', woodDark: '#5C3A26',
  grass: '#4E9E5A', grassDark: '#356E47', grassLight: '#7CC46F', water: '#3D7BD9', waterLight: '#7FB6F2', sky1: '#2A1B5C',
  sky2: '#5C3394', sky3: '#B26AC9', sky4: '#F2A07B', leaf: '#3F8A4E', leafDark: '#2C5E3D', white: '#FFFFFF',
};

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return c;
}

export function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function px(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
}

/** Círculo relleno por píxeles enteros. */
export function disc(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  ctx.fillStyle = color;
  for (let y = -r; y <= r; y++) {
    const w = Math.round(Math.sqrt(r * r - y * y));
    ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
  }
}

export function poly(ctx: CanvasRenderingContext2D, pts: [number, number][], color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

/** Dibuja un sprite ASCII. Cada carácter es un píxel; '.' es transparente. */
export function sprite(ctx: CanvasRenderingContext2D, rows: string[], palette: Record<string, string>, x: number, y: number, scale = 1, flip = false) {
  const w = Math.max(...rows.map((r) => r.length));
  for (let j = 0; j < rows.length; j++) {
    const row = rows[j];
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      const xi = flip ? w - 1 - i : i;
      ctx.fillRect(Math.round(x + xi * scale), Math.round(y + j * scale), scale, scale);
    }
  }
}

export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
  r = f(r); g = f(g); b = f(b);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

/** Bandas de cielo con tramado de 2 colores, al estilo de consola. */
export function skyBands(ctx: CanvasRenderingContext2D, w: number, h: number, colors: string[]) {
  const band = h / colors.length;
  colors.forEach((c, i) => {
    rect(ctx, 0, i * band, w, band + 1, c);
    if (i < colors.length - 1) {
      ctx.fillStyle = colors[i + 1];
      const y0 = Math.round((i + 1) * band - 3);
      for (let y = y0; y < y0 + 3; y++) for (let x = (y % 2); x < w; x += 2) ctx.fillRect(x, y, 1, 1);
    }
  });
}

/** Ruido determinista por coordenadas (para texturas estables). */
export function hash2(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
