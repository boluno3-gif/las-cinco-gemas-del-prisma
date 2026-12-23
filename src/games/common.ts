// Utilidades compartidas por los minirretos: DOM, lienzos en unidades lógicas,
// entrada de un solo puntero, trazos (con trazo asistido) y geometría.
import type { GameEnv } from './types';

export type Pt = { x: number; y: number };

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string, attrs: Record<string, string> = {}): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}

/** Botón táctil (≥64 de alto por CSS). Registra actividad y deduplica doble toque. */
export function btn(label: string, onClick: () => void, env: GameEnv | null, cls = 'mg-btn', ariaLabel?: string): HTMLButtonElement {
  const b = h('button', cls, label, { type: 'button' });
  if (ariaLabel) b.setAttribute('aria-label', ariaLabel);
  let last = 0;
  b.addEventListener('click', () => {
    const now = performance.now();
    if (now - last < 250) return;
    last = now;
    env?.activity();
    onClick();
  });
  return b;
}

/**
 * Lienzo con resolución interna `ratio`× sobre un tamaño lógico w×h. `ctx` ya
 * está escalado: se dibuja en unidades lógicas. `toLocal` convierte eventos de
 * puntero a unidades lógicas aunque el escenario esté escalado por CSS.
 */
export function board(w: number, h_: number, ratio = 2, cls = 'mg-canvas') {
  const canvas = h('canvas', cls, undefined, { 'data-activity': '1' });
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h_ * ratio);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h_}px`;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const toLocal = (e: { clientX: number; clientY: number }): Pt => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * w, y: ((e.clientY - r.top) / r.height) * h_ };
  };
  const clear = () => { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.restore(); };
  return { canvas, ctx, toLocal, clear, w, h: h_ };
}

/** Un solo puntero activo: un segundo dedo se ignora. pointercancel cancela la acción provisional. */
export function singlePointer(target: HTMLElement, handlers: {
  down?: (e: PointerEvent) => void; move?: (e: PointerEvent) => void; up?: (e: PointerEvent) => void; cancel?: () => void;
}) {
  let active: number | null = null;
  target.style.touchAction = 'none';
  target.addEventListener('pointerdown', (e) => {
    if (active !== null) return;
    active = e.pointerId;
    try { target.setPointerCapture(e.pointerId); } catch { /* sin captura */ }
    handlers.down?.(e);
  });
  target.addEventListener('pointermove', (e) => { if (e.pointerId === active) handlers.move?.(e); });
  const end = (e: PointerEvent) => { if (e.pointerId !== active) return; active = null; handlers.up?.(e); };
  target.addEventListener('pointerup', end);
  target.addEventListener('pointercancel', (e) => { if (e.pointerId !== active) return; active = null; handlers.cancel?.(); });
  target.addEventListener('lostpointercapture', (e) => { if (e.pointerId === active) { active = null; handlers.up?.(e); } });
}

/**
 * Captura de trazos. En modo normal, un trazo es un gesto continuo. En trazo
 * asistido, cada toque añade un punto y el sistema une los puntos; un toque a
 * más de `joinDist` del último punto empieza un trazo nuevo.
 */
export function strokeInput(b: ReturnType<typeof board>, env: GameEnv, cb: {
  begin?: (p: Pt) => boolean | void;          // devuelve false para no empezar
  point: (p: Pt, stroke: Pt[]) => void;       // cada punto añadido
  end?: (stroke: Pt[]) => void;               // trazo cerrado
}, joinDist = 70) {
  let current: Pt[] | null = null;
  let assistedStroke: Pt[] | null = null;
  singlePointer(b.canvas, {
    down: (e) => {
      env.activity();
      const p = b.toLocal(e);
      if (env.assistedStroke) {
        const last = assistedStroke?.[assistedStroke.length - 1];
        if (!assistedStroke || !last || Math.hypot(last.x - p.x, last.y - p.y) > joinDist) {
          if (assistedStroke) cb.end?.(assistedStroke);
          if (cb.begin?.(p) === false) { assistedStroke = null; return; }
          assistedStroke = [];
        }
        // Une el punto anterior con el nuevo mediante puntos intermedios.
        if (last && assistedStroke.length) for (const q of interpolate(last, p, 4)) { assistedStroke.push(q); cb.point(q, assistedStroke); }
        assistedStroke.push(p);
        cb.point(p, assistedStroke);
        return;
      }
      if (cb.begin?.(p) === false) return;
      current = [p];
      cb.point(p, current);
    },
    move: (e) => {
      if (!current) return;
      const p = b.toLocal(e);
      const last = current[current.length - 1];
      if (Math.hypot(last.x - p.x, last.y - p.y) < 1.5) return;
      for (const q of interpolate(last, p, 4)) { current.push(q); cb.point(q, current); }
      current.push(p);
      cb.point(p, current);
    },
    up: () => { if (current) { const s = current; current = null; env.activity(); cb.end?.(s); } },
    cancel: () => { if (current) { const s = current; current = null; cb.end?.(s); } },
  });
  return {
    /** Cierra el trazo asistido en curso (p. ej. al pulsar «Otra forma»). */
    flush() { if (assistedStroke) { const s = assistedStroke; assistedStroke = null; cb.end?.(s); } if (current) { const s = current; current = null; cb.end?.(s); } },
  };
}

/** Puntos intermedios entre a y b separados como mucho `step` unidades (sin incluir a ni b). */
export function interpolate(a: Pt, b: Pt, step: number): Pt[] {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  const n = Math.floor(d / step);
  const out: Pt[] = [];
  for (let i = 1; i < n; i++) out.push({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n });
  return out;
}

export function distToSegment(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export function distToPolyline(p: Pt, line: Pt[]): number {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) best = Math.min(best, distToSegment(p, line[i], line[i + 1]));
  if (line.length === 1) best = Math.hypot(p.x - line[0].x, p.y - line[0].y);
  return best;
}

/** Remuestrea una polilínea cada `step` unidades. */
export function resample(line: Pt[], step: number): Pt[] {
  if (line.length < 2) return line.slice();
  const out: Pt[] = [line[0]];
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i];
    for (const q of interpolate(a, b, step)) out.push(q);
    out.push(b);
  }
  return out;
}

/** Curva cuadrática muestreada (guías de trazo). */
export function quad(a: Pt, c: Pt, b: Pt, n = 16): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push({ x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y });
  }
  return out;
}

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const round1 = (v: number) => Math.round(v * 10) / 10;

export function sleep(ms: number, signal?: { skipped: boolean }): Promise<void> {
  return new Promise((res) => {
    if (signal?.skipped) return res();
    const start = performance.now();
    const tick = () => (signal?.skipped || performance.now() - start >= ms ? res() : requestAnimationFrame(tick));
    requestAnimationFrame(tick);
  });
}

/** Anima `fn(t)` con t de 0 a 1. Con movimiento reducido salta al estado final. */
export function animate(ms: number, fn: (t: number) => void, env: GameEnv, signal?: { skipped: boolean }): Promise<void> {
  if (env.reducedMotion || signal?.skipped) { fn(1); return Promise.resolve(); }
  return new Promise((res) => {
    const start = performance.now();
    const tick = () => {
      const t = Math.min(1, (performance.now() - start) / ms);
      fn(signal?.skipped ? 1 : t);
      if (t >= 1 || signal?.skipped) res(); else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

/** Mano demostrativa sobre la primera pieza; desaparece con el primer toque del reto. */
export function demoHand(root: HTMLElement, x: number, y: number, env: GameEnv) {
  const hand = h('div', 'mg-hand' + (env.reducedMotion ? ' still' : ''), '☝', { 'aria-hidden': 'true' });
  hand.style.left = `${x}px`;
  hand.style.top = `${y}px`;
  root.appendChild(hand);
  const remove = () => { hand.remove(); root.removeEventListener('pointerdown', remove, true); };
  root.addEventListener('pointerdown', remove, true);
  return remove;
}
