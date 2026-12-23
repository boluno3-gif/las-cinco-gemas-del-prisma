// CatalogMatcher (capítulos 2.4 y 2.5).
//
// Recomendación: (1) candidatos = cursos no Kids con la relación más alta con la
// clase principal; (2) gana el de mayor Σ S(c)·F(k,c) sobre la clase principal y
// la afinidad secundaria; (3) empate → curso por defecto editorial de la clase,
// después orden de tipo (iniciación primero) y prioridad editorial.
//
// Nota de interpretación: el cap. 6.6 dice que la afinidad secundaria «interviene
// en la elección del curso recomendado», y el recorrido de ejemplo (C07 14,1 ·
// C06 7,8 · C08 5,0 → I05) solo es coherente si el sumatorio de la recomendación
// usa la clase principal y la secundaria. La lista completa (S06T) se ordena con
// el sumatorio sobre todas las clases.
import { CLASS_IDS, type ClassId } from '../content/classes';
import { CATALOG, relation, isValidCourseUrl, type CourseDefinition, type CourseCategory } from '../content/catalog';

export type Scores = Record<ClassId, number>;

export function affinityOf(course: CourseDefinition, scores: Scores, only?: ClassId[]): number {
  const classes = only ?? CLASS_IDS;
  return Math.round(classes.reduce((s, c) => s + (scores[c] ?? 0) * relation(course, c), 0) * 100) / 100;
}

function activeCourses(): CourseDefinition[] {
  return CATALOG.filter((c) => c.editorialActive && isValidCourseUrl(c.url));
}

export interface Recommendation {
  course: CourseDefinition;
  affinity: number;
  reasonClass: ClassId;
}

export function candidateFor(main: ClassId, scores: Scores, secondary: ClassId | null): Recommendation | null {
  const pool = activeCourses().filter((c) => c.category !== 'kids');
  const best = Math.max(0, ...pool.map((c) => relation(c, main)));
  if (best === 0) return null;
  const candidates = pool.filter((c) => relation(c, main) === best);
  const consider: ClassId[] = secondary ? [main, secondary] : [main];
  const scored = candidates.map((c) => ({ course: c, affinity: affinityOf(c, scores, consider) }));
  const top = Math.max(...scored.map((s) => s.affinity));
  const tied = scored.filter((s) => s.affinity === top);
  let chosen = tied[0];
  if (tied.length > 1) {
    // Regla específica de C08: M04 si la afinidad con C07 o C09 supera a la de C05 o C06.
    if (main === 'C08') {
      const want3d = Math.max(scores.C07, scores.C09) > Math.max(scores.C05, scores.C06);
      const id = want3d ? 'M04' : 'M02';
      chosen = tied.find((t) => t.course.id === id) ?? chosen;
    } else {
      const def = tied.find((t) => t.course.editorialDefaultFor.includes(main));
      chosen = def ?? tied.slice().sort((a, b) =>
        (a.course.typeOrder - b.course.typeOrder) || (a.course.editorialPriority - b.course.editorialPriority))[0];
    }
  }
  return { course: chosen.course, affinity: chosen.affinity, reasonClass: main };
}

export interface ListedCourse {
  course: CourseDefinition;
  affinity: number;
  fits: boolean;        // «Encaja contigo»: relación 2 o 3 con la clase principal
  idea: boolean;        // «Ideas para empezar» (perfil Explorador)
  highlighted: boolean; // la otra afinidad en empate
}

export type ListFilter = 'all' | CourseCategory;

/** Lista completa ordenada por afinidad; a igualdad por tipo e ID. Los filtros no cambian el orden. */
export function listAll(scores: Scores, mainClasses: ClassId[], filter: ListFilter, opts: { explorer?: boolean; highlightId?: string } = {}): ListedCourse[] {
  const list = activeCourses().map((course) => ({
    course,
    affinity: affinityOf(course, scores),
    fits: mainClasses.some((m) => relation(course, m) >= 2),
    idea: !!opts.explorer && ['I06', 'I03', 'I09'].includes(course.id),
    highlighted: course.id === opts.highlightId,
  }));
  list.sort((a, b) =>
    (Number(b.idea) - Number(a.idea)) || (b.affinity - a.affinity) ||
    (a.course.typeOrder - b.course.typeOrder) || a.course.id.localeCompare(b.course.id));
  return filter === 'all' ? list : list.filter((l) => l.course.category === filter);
}
