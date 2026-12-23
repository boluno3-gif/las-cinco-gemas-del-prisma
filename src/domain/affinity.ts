// AffinityEngine (capítulos 6.5 y 6.6). Función pura: recibe las resoluciones
// y devuelve puntuaciones, clase principal, secundaria, empate o Explorador.
import { CLASS_IDS, type ClassId } from '../content/classes';
import type { EncounterId } from '../content/story';

export interface Resolution {
  encounterId: EncounterId;
  order: number;                 // 0..5, orden cronológico
  by: ClassId | 'lumi';          // objeto con el que se resolvió o ayuda de Lumi
  objectId?: string;
  quality: number;               // 0..100
  assisted: boolean;             // «Ver ejemplo» (ya no se ofrece; se conserva por compatibilidad)
  complete: boolean;             // para el sello «Idea creada» / «Idea explorada»
  seconds?: number;              // tiempo con el minirreto abierto (todas las visitas)
  tries?: number;                // intentos de más: «Probar» después del primero + «Reiniciar pieza»
}

export type Outcome =
  | { kind: 'class'; main: ClassId; secondary: ClassId | null }
  | { kind: 'tie'; classes: [ClassId, ClassId]; secondary: ClassId | null }
  | { kind: 'explorer' };

export interface AffinityResult {
  scores: Record<ClassId, number>;
  solvedCount: Record<ClassId, number>;
  lastUsed: Record<ClassId, number>;
  outcome: Outcome;
}

const round1 = (x: number) => Math.round(x * 10) / 10;

/**
 * Puntos por encuentro (máx. 8). Elegir un objeto ya dice algo de ti, pero hacerlo
 * bien, rápido y a la primera puntúa más:
 *   elegir 2 · calidad 0–3 (precisión del trazo, del montaje…) · resuelto +1
 *   y, solo si está resuelto: rapidez 0–1 y pocos intentos 0–1.
 * Fallar nunca resta: solo suma menos. Lumi no suma.
 */
export const POINTS = { choice: 2, quality: 3, complete: 1, speed: 1, tries: 1 };
/** Rapidez: hasta FAST s puntúa entero; a partir de SLOW s, nada (lineal en medio). */
export const FAST_S = 40, SLOW_S = 120;

/** Calidad × 3 / 100, redondeada a una décima. «Ver ejemplo» → 0. */
export function precisionPoints(quality: number, assisted: boolean): number {
  if (assisted) return 0;
  const q = Math.max(0, Math.min(100, quality));
  return round1((q * POINTS.quality) / 100);
}

export function speedPoints(seconds: number | undefined): number {
  if (seconds === undefined || !Number.isFinite(seconds)) return 0;
  if (seconds <= FAST_S) return POINTS.speed;
  if (seconds >= SLOW_S) return 0;
  return round1(POINTS.speed * (SLOW_S - seconds) / (SLOW_S - FAST_S));
}

export function triesPoints(tries: number | undefined): number {
  if (tries === undefined) return 0;
  return tries <= 0 ? POINTS.tries : tries === 1 ? round1(POINTS.tries / 2) : 0;
}

export function pointsFor(r: Resolution): number {
  if (r.by === 'lumi') return 0;
  let p = POINTS.choice + precisionPoints(r.quality, r.assisted);
  if (r.complete) p += POINTS.complete + speedPoints(r.seconds) + triesPoints(r.tries);
  return round1(p);
}

export function computeScores(resolutions: Resolution[]) {
  const scores = Object.fromEntries(CLASS_IDS.map((c) => [c, 0])) as Record<ClassId, number>;
  const solvedCount = Object.fromEntries(CLASS_IDS.map((c) => [c, 0])) as Record<ClassId, number>;
  const lastUsed = Object.fromEntries(CLASS_IDS.map((c) => [c, -1])) as Record<ClassId, number>;
  // Un solo PATH_RESOLVED por encuentro.
  const seen = new Set<string>();
  for (const r of resolutions) {
    if (seen.has(r.encounterId)) continue;
    seen.add(r.encounterId);
    if (r.by === 'lumi') continue;
    scores[r.by] = round1(scores[r.by] + pointsFor(r));
    solvedCount[r.by] += 1;
    lastUsed[r.by] = Math.max(lastUsed[r.by], r.order);
  }
  return { scores, solvedCount, lastUsed };
}

/** Orden de clases: puntos, después resoluciones, después la más reciente. */
export function rankClasses(scores: Record<ClassId, number>, solved: Record<ClassId, number>, last: Record<ClassId, number>): ClassId[] {
  return CLASS_IDS.slice().sort((a, b) =>
    (scores[b] - scores[a]) || (solved[b] - solved[a]) || (last[b] - last[a]) || a.localeCompare(b));
}

export function evaluate(resolutions: Resolution[]): AffinityResult {
  const { scores, solvedCount, lastUsed } = computeScores(resolutions);
  const selfSolved = Object.values(solvedCount).reduce((s, n) => s + n, 0);
  if (selfSolved < 2) return { scores, solvedCount, lastUsed, outcome: { kind: 'explorer' } };

  const ranked = rankClasses(scores, solvedCount, lastUsed);
  const [a, b] = ranked;
  const fullTie = scores[a] === scores[b] && solvedCount[a] === solvedCount[b] && lastUsed[a] === lastUsed[b] && scores[a] > 0;
  const findSecondary = (exclude: ClassId[]) => ranked.find((c) => !exclude.includes(c) && scores[c] >= 3) ?? null;
  if (fullTie) {
    return { scores, solvedCount, lastUsed, outcome: { kind: 'tie', classes: [a, b], secondary: findSecondary([a, b]) } };
  }
  return { scores, solvedCount, lastUsed, outcome: { kind: 'class', main: a, secondary: findSecondary([a]) } };
}

/** Motivos de S05: traducen los objetos usados de la clase principal. */
export function buildReasons(main: ClassId, resolutions: Resolution[], didOf: (objectId: string) => string): string | null {
  const used = resolutions.filter((r) => r.by === main && r.objectId);
  if (!used.length) return null;
  const phrases = used.slice(0, 2).map((r) => didOf(r.objectId!));
  let text = phrases.length === 2 ? `${phrases[0]} y ${phrases[1]}` : phrases[0];
  text = text.charAt(0).toUpperCase() + text.slice(1);
  if (used.some((r) => !r.assisted && r.quality >= 85)) text += ', y te salió con mucha precisión';
  return text + '.';
}
