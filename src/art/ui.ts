// Piezas de interfaz del acabado v1.1 dibujadas por código: marcos violeta
// tallados, pergaminos, botones dorados y placas. Se generan como imágenes
// 9-slice (border-image) a escala ×2 para que cada píxel de arte mida 2 px.
import { PAL, shade } from './pixel';

const U = 2; // píxeles CSS por píxel de arte

type Painter = (P: (x: number, y: number, w: number, h: number, c: string) => void, w: number, h: number) => void;

function art(w: number, h: number, paint: Painter): string {
  const c = document.createElement('canvas');
  c.width = w * U;
  c.height = h * U;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const P = (x: number, y: number, ww: number, hh: number, col: string) => {
    if (ww <= 0 || hh <= 0) return;
    ctx.fillStyle = col;
    ctx.fillRect(x * U, y * U, ww * U, hh * U);
  };
  paint(P, w, h);
  return c.toDataURL('image/png');
}

/** Anillo rectangular de 1 px de arte, con luz arriba-izquierda y sombra abajo-derecha. */
function ring(P: Parameters<Painter>[0], w: number, h: number, i: number, light: string, dark: string, cut = 0) {
  P(i + cut, i, w - 2 * i - 2 * cut, 1, light);          // arriba
  P(i, i + cut, 1, h - 2 * i - 2 * cut, light);          // izquierda
  P(i + cut, h - 1 - i, w - 2 * i - 2 * cut, 1, dark);   // abajo
  P(w - 1 - i, i + cut, 1, h - 2 * i - 2 * cut, dark);   // derecha
}

/** Remache con gema en una esquina (rombo de 7×7 con engaste dorado). */
function rivet(P: Parameters<Painter>[0], cx: number, cy: number, gem: string) {
  P(cx - 1, cy - 3, 3, 1, PAL.outline); P(cx - 2, cy - 2, 5, 1, PAL.outline); P(cx - 3, cy - 1, 7, 3, PAL.outline);
  P(cx - 2, cy + 2, 5, 1, PAL.outline); P(cx - 1, cy + 3, 3, 1, PAL.outline);
  P(cx - 1, cy - 2, 3, 1, '#FFE09B'); P(cx - 2, cy - 1, 5, 3, '#D9A440'); P(cx - 1, cy + 2, 3, 1, '#9A6424');
  P(cx, cy - 1, 1, 3, gem); P(cx - 1, cy, 3, 1, gem);
  P(cx, cy - 1, 1, 1, '#E8FFFF');
}

/** Marco violeta tallado (20×20, slice 8): sombra exterior, canto biselado,
 *  filete dorado, ranura oscura y superficie interior. */
function violetFrame(edge: string, edgeLight: string, surface: string, gem: string | null): string {
  return art(20, 20, (P, w, h) => {
    P(2, 2, w - 4, h - 4, surface);
    ring(P, w, h, 0, PAL.outline, PAL.outline, 3);
    // escalones de las esquinas
    for (const [x, y] of [[1, 2], [2, 1], [w - 2, 2], [w - 3, 1], [1, h - 3], [2, h - 2], [w - 2, h - 3], [w - 3, h - 2]]) P(x, y, 1, 1, PAL.outline);
    ring(P, w, h, 1, edgeLight, shade(edge, -0.4), 2);
    ring(P, w, h, 2, shade(edge, 0.2), shade(edge, -0.28), 1);
    ring(P, w, h, 3, edge, shade(edge, -0.2));
    ring(P, w, h, 4, shade(edge, -0.1), shade(edge, -0.35));
    ring(P, w, h, 5, '#1A1230', '#1A1230');
    ring(P, w, h, 6, '#F1C25E', '#A86E28');
    ring(P, w, h, 7, '#2A1E48', '#2A1E48');
    if (gem) {
      const k = 3;
      for (const [x, y] of [[k, k], [w - 1 - k, k], [k, h - 1 - k], [w - 1 - k, h - 1 - k]]) rivet(P, x, y, gem);
    }
  });
}

function smallPlate(edge: string, edgeLight: string, surface: string, accent: string): string {
  return art(12, 12, (P, w, h) => {
    P(1, 1, w - 2, h - 2, surface);
    ring(P, w, h, 0, PAL.outline, PAL.outline, 1);
    ring(P, w, h, 1, edgeLight, shade(edge, -0.35));
    ring(P, w, h, 2, accent, shade(accent, -0.35));
    // brillo interior superior
    P(3, 3, w - 6, 1, shade(surface, 0.12));
  });
}

/** Botón dorado: bisel claro arriba, cara ámbar, canto de cobre y sombra de apoyo.
 *  Pulsado: baja 2 unidades y la sombra se reduce. */
function goldButton(pressed: boolean): string {
  return art(16, 16, (P, w) => {
    const t = pressed ? 2 : 0;          // desplazamiento vertical
    const b = t + 13;                   // última fila del cuerpo
    const ol = '#4A2A0E';
    if (!pressed) P(2, 14, w - 4, 2, 'rgba(13,16,40,.55)');
    P(1, t + 1, w - 2, 12, PAL.gold);
    P(2, t, w - 4, 1, ol); P(2, b, w - 4, 1, ol);
    P(0, t + 2, 1, 10, ol); P(w - 1, t + 2, 1, 10, ol);
    P(1, t + 1, 1, 1, ol); P(w - 2, t + 1, 1, 1, ol); P(1, b - 1, 1, 1, ol); P(w - 2, b - 1, 1, 1, ol);
    P(2, t + 1, w - 4, 2, '#FFE09B'); P(1, t + 2, 1, 7, '#FFE09B'); P(3, t + 3, w - 6, 1, '#FFD27A');
    const cop = pressed ? 2 : 3;
    P(2, b - cop, w - 4, cop, '#B8692A'); P(2, b - cop, w - 4, 1, '#D88A3A');
    P(w - 2, t + 2, 1, 10 - cop, '#D08A36');
  });
}

/** Pergamino: marfil cálido, sombra ocre, pliegues y desgaste solo en el borde. */
function parchment(): string {
  return art(20, 20, (P, w, h) => {
    P(1, 1, w - 2, h - 2, PAL.paper);
    ring(P, w, h, 0, '#5A3418', '#5A3418', 1);
    ring(P, w, h, 1, '#E7C48A', PAL.paperShadow);
    ring(P, w, h, 2, '#F9E8C6', '#DDB57A');
    // manchas y desgaste del borde (zona de 6 px)
    const spots: [number, number][] = [[4, 3], [13, 4], [3, 12], [16, 15], [9, 16], [16, 6], [5, 16], [3, 6]];
    for (const [x, y] of spots) P(x, y, 1, 1, '#E3C08A');
    P(0, 6, 1, 2, 'rgba(0,0,0,0)');
    // pliegue sutil cerca del borde
    P(3, 4, 1, 1, '#FFF4DC'); P(16, 3, 1, 1, '#FFF4DC');
  });
}

/** Cartela de título con extremos enrollados fuera de la caja de texto. */
function banner(): string {
  return art(36, 20, (P, w, h) => {
    const L = 12;
    // cuerpo
    P(L - 2, 2, w - 2 * L + 4, h - 4, PAL.paper);
    P(L - 2, 2, w - 2 * L + 4, 1, '#5A3418'); P(L - 2, h - 3, w - 2 * L + 4, 1, '#5A3418');
    P(L - 2, 3, w - 2 * L + 4, 1, '#FFF1D2'); P(L - 2, h - 4, w - 2 * L + 4, 1, PAL.paperShadow);
    P(L - 2, h - 5, w - 2 * L + 4, 1, '#E7C48A');
    // rollos laterales
    for (const side of [0, 1]) {
      const x0 = side ? w - L : 0;
      const fx = (x: number) => (side ? x0 + (L - 1 - x) : x0 + x);
      const col = (x: number, y: number, hh: number, c: string) => P(fx(x), y, 1, hh, c);
      // cola que asoma por detrás
      for (let x = 0; x < 5; x++) col(x, 7 + Math.abs(2 - x), h - 10 - Math.abs(2 - x) * 2, x === 0 ? '#5A3418' : '#C89557');
      col(0, 8, 4, '#5A3418');
      // rollo
      col(4, 3, h - 6, '#5A3418');
      col(5, 2, h - 4, '#E7C48A');
      col(6, 1, h - 2, '#F4DFB6');
      col(7, 1, h - 2, '#FFF1D2');
      col(8, 1, h - 2, '#F4DFB6');
      col(9, 1, h - 2, '#C89557');
      col(10, 2, h - 4, '#5A3418');
      P(fx(5), 0, 1, 1, '#5A3418'); P(fx(6), 0, 4, 1, '#5A3418'); P(side ? fx(9) : fx(6), 0, 1, 1, '#5A3418');
      P(side ? fx(9) : fx(5), h - 1, 5, 1, '#5A3418');
      P(fx(6), 1, 3, 1, '#5A3418');
    }
  });
}

function cyanSelected(): string {
  return art(12, 12, (P, w, h) => {
    P(1, 1, w - 2, h - 2, '#22406A');
    ring(P, w, h, 0, PAL.ink, PAL.ink, 1);
    ring(P, w, h, 1, '#BFF7F8', PAL.cyan);
    ring(P, w, h, 2, PAL.cyan, '#2E9EA4');
    P(3, 3, w - 6, 1, '#2E5A7A');
  });
}

let installed = false;

/** Publica las imágenes como variables CSS en la raíz (una sola vez). */
export function installUiArt() {
  if (installed) return;
  installed = true;
  const root = document.documentElement.style;
  const vars: Record<string, string> = {
    '--img-frame': violetFrame('#6A3FAE', '#C9B0F0', 'rgba(36,27,64,.96)', PAL.cyan),
    '--img-frame-gold': violetFrame('#7A4AC0', '#FFE09B', 'rgba(36,27,64,.96)', PAL.gold),
    '--img-window': violetFrame('#6A3FAE', '#C9B0F0', 'rgba(0,0,0,0)', PAL.cyan),
    '--img-plate': smallPlate('#5C3394', '#B99CE3', '#3A2766', '#D9A440'),
    '--img-plate-dark': smallPlate('#3A2766', '#7E62B0', '#1E1838', '#8E6AC8'),
    '--img-selected': cyanSelected(),
    '--img-gold': goldButton(false),
    '--img-gold-pressed': goldButton(true),
    '--img-paper': parchment(),
    '--img-banner': banner(),
  };
  for (const [k, v] of Object.entries(vars)) root.setProperty(k, `url("${v}")`);
}

/** Icono de altavoz de 12×12 para el control de sonido. */
export function drawSpeaker(ctx: CanvasRenderingContext2D, on: boolean) {
  ctx.clearRect(0, 0, 12, 12);
  const R = (x: number, y: number, w: number, h: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  R(1, 4, 3, 4, PAL.light); R(4, 3, 1, 6, PAL.light); R(5, 2, 1, 8, PAL.light); R(6, 1, 1, 10, PAL.light);
  if (on) { R(8, 4, 1, 4, PAL.cyan); R(10, 2, 1, 8, PAL.cyan); R(9, 3, 1, 1, PAL.cyan); R(9, 8, 1, 1, PAL.cyan); }
  else { for (let i = 0; i < 4; i++) { R(8 + i, 4 + i, 1, 1, PAL.coral); R(11 - i, 4 + i, 1, 1, PAL.coral); } }
}

// ───────────────────── Fuente de píxeles 5×7 (sin archivos externos) ─────────────────────
const GLYPHS: Record<string, string> = {
  A: '.###.#...##...#######...##...##...#', B: '####.#...##...#####.#...##...#####.', C: '.###.#...##....#....#....#...#.###.',
  D: '####.#...##...##...##...##...#####.', E: '######....#....####.#....#....#####', F: '######....#....####.#....#....#....',
  G: '.###.#...##....#.####...##...#.####', H: '#...##...##...#######...##...##...#', I: '.###...#....#....#....#....#...###.',
  J: '..###...#....#....#.#..#.#..#..##..', K: '#...##..#.#.#..##...#.#..#..#.#...#', L: '#....#....#....#....#....#....#####',
  M: '#...###.###.#.##.#.##...##...##...#', N: '#...###..##.#.##..###...##...##...#', O: '.###.#...##...##...##...##...#.###.',
  P: '####.#...##...#####.#....#....#....', Q: '.###.#...##...##...##...##...#.###....#.....#', R: '####.#...##...#####.#.#..#..#.#...#',
  S: '.#####....#.....###.....#....#####.', T: '#####..#....#....#....#....#....#..', U: '#...##...##...##...##...##...#.###.',
  V: '#...##...##...##...##...#.#.#...#..', W: '#...##...##...##.#.##.#.###.###...#', X: '#...##...#.#.#...#...#.#.#...##...#',
  Y: '#...##...#.#.#...#....#....#....#..', Z: '#####....#...#...#...#...#....#####',
  a: '...........###.....#.#####...#.####', b: '#....#....####.#...##...##...#####.', c: '...........###.#....#....#...#.###.',
  d: '....#....#.#####...##...##...#.####', e: '...........###.#...#######.....###.', f: '..##..#...####..#....#....#....#...',
  g: '...........#####...##...##...#.####....#.###.', h: '#....#....####.#...##...##...##...#', i: '..#.......##....#....#....#....###.',
  j: '...#........##....#....#....#....#.#..#..##..', k: '#....#....#..#.#.#..##...#.#..#..#.', l: '.##....#....#....#....#....#...###.',
  m: '..........##.#.#.#.##.#.##.#.##.#.#', n: '..........####.#...##...##...##...#', o: '...........###.#...##...##...#.###.',
  p: '..........####.#...##...##...#####.#....#....', q: '...........#####...##...##...#.####....#....#', r: '..........#.##.##..##....#....#....',
  s: '...........#####.....###.....#####.', t: '.#....#...####..#....#....#..#..##.', u: '..........#...##...##...##..##.##.#',
  v: '..........#...##...##...#.#.#...#..', w: '..........#...##...##.#.##.#.#.#.#.', x: '..........#...#.#.#...#...#.#.#...#',
  y: '..........#...##...##...##...#.####....#.###.', z: '..........#####...#...#...#...#####', ' ': '...................................',
  '>': '#....##...###..####.###..##...#....',
  '¡': '..#.........#....#....#....#....#..', '!': '..#....#....#....#....#.........#..', '·': '.................#.................',
};
const ACCENT: Record<string, string> = { 'á': 'a', 'é': 'e', 'í': 'i', 'ó': 'o', 'ú': 'u', 'Á': 'A', 'É': 'E', 'Í': 'I', 'Ó': 'O', 'Ú': 'U' };

function glyph(ch: string): string {
  if (ch === 'ñ') return '.###.' + '.....' + GLYPHS.n.slice(10);
  const base = ACCENT[ch];
  if (base) {
    const g = GLYPHS[base];
    return base === base.toUpperCase() ? '...#.' + g.slice(5) : '...#.' + '..#..' + g.slice(10);
  }
  return GLYPHS[ch] ?? GLYPHS[' '];
}

/** Texto en fuente de píxeles 5×7 con sombra de 1 px; devuelve un lienzo a 1:1 de arte. */
/** Letras anchas (8 columnas) para la negrita, donde duplicar píxeles las empastaría. */
const BOLD_WIDE: Record<string, string[]> = {
  m: ['........', '........', '#######.', '##.##.##', '##.##.##', '##.##.##', '##.##.##'],
  w: ['........', '........', '##.##.##', '##.##.##', '##.##.##', '##.##.##', '.######.'],
  M: ['##....##', '###..###', '########', '##.##.##', '##....##', '##....##', '##....##'],
  W: ['##....##', '##....##', '##....##', '##....##', '##.##.##', '########', '.##..##.'],
};

export function pixelText(text: string, fg: string, shadow: string, bold = false): HTMLCanvasElement {
  const B = bold ? 1 : 0; // negrita: cada píxel se duplica a la derecha
  // Espaciado proporcional: cada letra ocupa sus columnas con tinta + 1 px de separación.
  const glyphs = [...text].map((ch) => {
    const wide = bold ? BOLD_WIDE[ch] : undefined;
    const g = wide ? wide.join('') : glyph(ch);
    const cols = wide ? 8 : 5, dil = wide ? 0 : B;
    let lo = cols, hi = -1;
    for (let k = 0; k < g.length; k++) if (g[k] === '#') { lo = Math.min(lo, k % cols); hi = Math.max(hi, k % cols); }
    return hi < 0 ? { g, cols, dil, lo: 0, w: 3 + B } : { g, cols, dil, lo, w: hi - lo + 1 + dil };
  });
  const h = glyphs.some((q) => q.g.length / q.cols > 7) ? 10 : 8; // 7 filas + descendentes + sombra
  const w = glyphs.reduce((n, q) => n + q.w + 1, 0) - 1;
  const c = document.createElement('canvas');
  c.width = Math.max(1, w); c.height = h;
  const ctx = c.getContext('2d')!;
  for (const [col, dy] of [[shadow, 1], [fg, 0]] as const) {
    ctx.fillStyle = col;
    let x = 0;
    for (const q of glyphs) {
      for (let k = 0; k < q.g.length; k++) if (q.g[k] === '#') ctx.fillRect(x + (k % q.cols) - q.lo, Math.floor(k / q.cols) + dy, 1 + q.dil, 1);
      x += q.w + 1;
    }
  }
  return c;
}

/** Texto grueso de bordes nítidos: tipografía negra a baja resolución, sin
 *  antialias (umbral de alfa), engrosada 1 px y con sombra de 1 px. Se muestra
 *  a ×2 con image-rendering: pixelated. Más legible que la rejilla 5×7. */
export function chunkyText(text: string, size: number, fg: string, shadow: string, thicken = false): HTMLCanvasElement {
  const font = `900 ${size}px "Arial Black", "Segoe UI Black", "Segoe UI", system-ui, sans-serif`;
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = font;
  const w = Math.ceil(probe.measureText(text).width) + 4, h = Math.ceil(size * 1.35) + 3;
  const mask = document.createElement('canvas');
  mask.width = w; mask.height = h;
  const m = mask.getContext('2d')!;
  m.font = font; m.textBaseline = 'middle'; m.fillStyle = '#000';
  for (const dx of thicken ? [0, 1] : [0]) m.fillText(text, 1 + dx, h / 2);
  const img = m.getImageData(0, 0, w, h);
  const on = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) on[i] = img.data[i * 4 + 3] > 90 ? 1 : 0;
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const ctx = out.getContext('2d')!;
  const paint = (col: string, oy: number) => {
    ctx.fillStyle = col;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on[y * w + x] && y + oy < h) ctx.fillRect(x, y + oy, 1, 1);
  };
  paint(shadow, 1);
  paint(fg, 0);
  return out;
}
