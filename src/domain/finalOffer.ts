// FinalOfferBuilder (capítulo 9). Función pura con las reglas del golpe final.
import { CLASS_IDS, type ClassId } from '../content/classes';
import { makeRng, shuffled } from './rng';
import { computeScores, rankClasses, type Resolution } from './affinity';

export interface FinalOffer {
  classes: ClassId[];      // tres clases, ya en el orden de posición alrededor del pedestal
  noneSolved: boolean;     // Lumi: «Probemos algo distinto»
}

export function buildFinalOffer(resolutions: Resolution[], triedClasses: ClassId[], seed: number): FinalOffer {
  const rng = makeRng(seed ^ 0x9e3779b9);
  const fixed = resolutions.filter((r) => r.encounterId !== 'R6');
  const { scores, solvedCount, lastUsed } = computeScores(fixed);
  const seedOrder = shuffled(CLASS_IDS, rng);
  const anySolved = Object.values(solvedCount).some((n) => n > 0);

  let picked: ClassId[] = [];
  if (anySolved) {
    // Orden por puntos → resoluciones → más reciente → rotación por semilla.
    const withPoints = rankClasses(scores, solvedCount, lastUsed)
      .filter((c) => scores[c] > 0)
      .sort((a, b) => (scores[b] - scores[a]) || (solvedCount[b] - solvedCount[a]) || (lastUsed[b] - lastUsed[a]) || (seedOrder.indexOf(a) - seedOrder.indexOf(b)));
    picked = withPoints.slice(0, 3);
    for (const c of triedClasses) if (picked.length < 3 && !picked.includes(c)) picked.push(c);
  }
  for (const c of seedOrder) if (picked.length < 3 && !picked.includes(c)) picked.push(c);

  // La posición alrededor del pedestal rota por semilla.
  return { classes: shuffled(picked, rng), noneSolved: !anySolved };
}
