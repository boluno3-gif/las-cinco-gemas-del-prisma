// Catálogo de EVAD (capítulo 2). 29 fichas revisadas el 26 de noviembre de 2026.
// Las relaciones clase-curso son decisiones editoriales (3 directa, 2 compartida, 1 complemento).
import type { ClassId } from './classes';

export type CourseCategory = 'iniciacion' | 'bootcamp' | 'experto' | 'master' | 'kids';

export interface CourseDefinition {
  id: string;
  officialTitle: string;
  category: CourseCategory;
  url: string;
  classRelations: Partial<Record<ClassId, 1 | 2 | 3>>;
  summary: string;
  typeOrder: number;
  editorialDefaultFor: ClassId[];
  accessNote?: string;
  editorialActive: boolean;
  reviewedAt: string;
  editorialPriority: number;
}

export const CATALOG_META = { schemaVersion: 1, catalogVersion: '2026.11.26-v2.0' };

export const CATEGORY_LABEL: Record<CourseCategory, string> = {
  iniciacion: 'Curso de iniciación',
  bootcamp: 'Bootcamp',
  experto: 'Titulación de experto',
  master: 'Máster',
  kids: 'EVAD Kids',
};

const TYPE_ORDER: Record<CourseCategory, number> = { iniciacion: 1, bootcamp: 2, experto: 3, master: 4, kids: 5 };
const BASE = 'https://evadformacion.com/';
const REVIEWED = '2026-11-26';
const ACCESS = 'Consulta el acceso con EVAD.';
const KIDS = 'Puedes revisarlo con tu familia. EVAD confirma el grupo adecuado.';

type Row = [string, string, CourseCategory, string, Partial<Record<ClassId, 1 | 2 | 3>>, string, ClassId[]?];

const ROWS: Row[] = [
  ['M01', 'Máster en Diseño y Programación de Videojuegos', 'master', 'master-diseno-programacion-videojuegos/', { C01: 2, C02: 3, C03: 3 }, 'Diseño y programación de juegos; una ruta amplia que también abarca la narrativa.'],
  ['M02', 'Máster Arte 2D y Animación para Videojuegos', 'master', 'master-arte-animacion-2d-videojuegos/', { C05: 3, C08: 3 }, 'Arte conceptual, personajes, interfaces y animación 2D.', ['C08']],
  ['M03', 'Máster Técnicas de Dibujo para Manga y Anime', 'master', 'master-dibujo-manga-anime/', { C06: 3, C05: 1, C01: 2 }, 'Dibujo manga, personajes, composición y narrativa visual.'],
  ['M04', 'Máster Arte 3D y Animación para Videojuegos', 'master', 'master-modelado-animacion-3d-videojuegos/', { C07: 3, C08: 3, C09: 1 }, 'Modelado, texturas, rigging y animación 3D.'],
  ['M05', 'Máster en Technical Artist en Unreal Engine', 'master', 'master-de-technical-artist-en-unreal-engine/', { C09: 3, C03: 2, C02: 1, C07: 1 }, 'Blueprints, materiales, shaders, VFX y optimización.'],
  ['M06', 'Máster Marketing y Comunicación para Videojuegos', 'master', 'master-de-marketing-y-comunicacion-para-videojuegos/', { C10: 3 }, 'Público, lanzamiento, comunicación y marketing de videojuegos.', ['C10']],
  ['E01', 'Experto en Creación de Videojuegos', 'experto', 'ciclo-formativo-medio-creacion-videojuegos/', { C01: 2, C02: 2, C03: 2, C05: 2, C07: 2, C08: 2 }, 'Itinerario amplio de creación de videojuegos: historia, arte y programación.', ['C01']],
  ['E02', 'Experto Superior en Creación de Videojuegos', 'experto', 'ciclo-tecnico-experto-creacion-videojuegos/', { C01: 2, C02: 2, C03: 2, C05: 2, C07: 2, C08: 2 }, 'Narrativa, arte, animación y programación de videojuegos.'],
  ['B01', 'Bootcamp Unreal Engine 5', 'bootcamp', 'bootcamp-unreal-engine-5/', { C03: 2, C09: 3, C02: 1 }, 'Entornos e interactividad con Unreal Engine 5.'],
  ['B02', 'Bootcamp Programación con Unity', 'bootcamp', 'bootcamp-programacion-con-unity/', { C03: 3, C02: 1 }, 'Lógica de juego con C# y Unity, sin conocimientos previos.'],
  ['B03', 'Bootcamp Full Training Unity y Unreal Engine 5', 'bootcamp', 'bootcamp-full-training-unity-unreal-5/', { C03: 3, C09: 2, C02: 1 }, 'Formación completa en Unity y Unreal Engine 5, sin conocimientos previos.'],
  ['B04', 'Bootcamp Modelado 3D para Videojuegos', 'bootcamp', 'bootcamp-modelado-3d-para-videojuegos/', { C07: 3 }, 'Modelado, escultura, texturas y render con Blender.'],
  ['B05', 'Bootcamp Arte Digital para Videojuegos', 'bootcamp', 'bootcamp-arte-digital-para-videojuegos/', { C05: 3, C08: 2 }, 'Concept, fondos, ilustración, animación e interfaces, desde cero.'],
  ['B06', 'Bootcamp de Dibujo Manga y Anime', 'bootcamp', 'bootcamp-dibujo-manga-y-anime/', { C06: 3, C05: 2, C01: 1 }, 'Personajes, fondos, color y narrativa visual de estilo manga.', ['C06']],
  ['B07', 'Bootcamp Full Stack Developer', 'bootcamp', 'bootcamp-full-stack-developer/', { C04: 3 }, 'Front-end, back-end, datos, Git y UX/UI: la ruta Full Stack.', ['C04']],
  ['B08', 'Bootcamp Modelado 3D con Maya', 'bootcamp', 'bootcamp-modelado-3d-con-maya/', { C07: 3, C08: 2, C09: 1 }, 'Modelado 3D con Maya, 100 % online y sin conocimientos previos.'],
  ['B09', 'Bootcamp VFX Artist con Houdini', 'bootcamp', 'bootcamp-vfx-art-houdini/', { C09: 3, C08: 1 }, 'Nodos, partículas y fluidos con Houdini, 100 % online.', ['C09']],
  ['I01', 'Curso de Programación C# en Unity', 'iniciacion', 'cursos-programacion-c-en-unity/', { C03: 3 }, 'Primeros scripts y lógica de juego, sin conocimientos previos.', ['C03']],
  ['I02', 'Curso de iniciación en Unreal Engine 5', 'iniciacion', 'curso-de-iniciacion-en-unreal-engine/', { C03: 2, C09: 2, C02: 1 }, 'Primeros pasos en Unreal Engine 5.'],
  ['I03', 'Curso de Ilustración Digital para Videojuegos', 'iniciacion', 'curso-ilustracion-digital-para-videojuegos/', { C05: 3, C06: 1 }, 'Base general de arte e ilustración digital para videojuegos.', ['C05']],
  ['I04', 'Curso de Concept Art Escenarios y Personajes', 'iniciacion', 'curso-de-iniciacion-en-concept-art-escenarios-personajes/', { C05: 3, C01: 1 }, 'Concept art de escenarios y personajes, con narrativa visual.'],
  ['I05', 'Curso de Modelado 3D con Blender', 'iniciacion', 'curso-modelado-3d-con-blender/', { C07: 3 }, 'Explora geometría, materiales e iluminación con Blender.', ['C07']],
  ['I06', 'Curso de Iniciación al Diseño de Juego', 'iniciacion', 'curso-diseno-de-juego/', { C02: 3, C01: 1 }, 'Reglas, niveles y experiencias de juego.', ['C02']],
  ['I07', 'Curso de Iniciación al Diseño Gráfico', 'iniciacion', 'curso-diseno-grafico/', { C05: 2, C10: 2 }, 'Comunicación visual y diseño gráfico.'],
  ['I08', 'Curso de Edición de Vídeo', 'iniciacion', 'curso-edicion-video/', { C09: 1, C10: 1 }, 'Montaje y edición de vídeo.'],
  ['I09', 'Curso de Mods para Videojuegos', 'iniciacion', 'curso-de-mods/', { C02: 2, C03: 2, C07: 1, C09: 1 }, 'Modificar juegos existentes: reglas, lógica y contenido.'],
  ['K01', 'EVAD Kids Programación', 'kids', 'evad-kids-extraescolares-programacion-videojuegos/', { C03: 3, C02: 2, C04: 1 }, 'De Scratch a Unity y C#. Extraescolar de 7 a 16 años.'],
  ['K02', 'EVAD Kids Arte Digital', 'kids', 'evad-kids-extraescolares-arte-digital/', { C05: 3, C06: 3, C07: 3, C08: 3, C01: 1, C09: 1 }, 'Arte digital 2D y 3D. Extraescolar de 7 a 16 años.'],
  ['K03', 'EVAD Kids Round One Arte y Programación', 'kids', 'evad-kids-extraescolares-arte-y-programacion/', { C01: 1, C02: 2, C03: 2, C04: 1, C05: 2, C06: 1, C07: 2, C08: 1, C09: 1, C10: 1 }, 'Exploración de arte 2D, 3D y Scratch. Extraescolar de 7 a 16 años.'],
];

export const CATALOG: CourseDefinition[] = ROWS.map(([id, title, category, slug, rel, summary, defaults], i) => ({
  id,
  officialTitle: title,
  category,
  url: BASE + slug,
  classRelations: rel,
  summary,
  typeOrder: TYPE_ORDER[category],
  editorialDefaultFor: defaults ?? [],
  accessNote: category === 'kids' ? KIDS : (category === 'master' || category === 'experto') ? ACCESS : undefined,
  editorialActive: true,
  reviewedAt: REVIEWED,
  editorialPriority: i,
}));

export function relation(course: CourseDefinition, c: ClassId): number {
  return course.classRelations[c] ?? 0;
}

/** CatalogRepository.validateUrls: HTTPS, host evadformacion.com e IDs únicos. */
export function validateCatalog(courses: CourseDefinition[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const c of courses) {
    if (seen.has(c.id)) errors.push(`ID duplicado ${c.id}`);
    seen.add(c.id);
    try {
      const u = new URL(c.url);
      if (u.protocol !== 'https:' || u.hostname !== 'evadformacion.com') errors.push(`URL no aprobada ${c.id}`);
    } catch { errors.push(`URL inválida ${c.id}`); }
  }
  return errors;
}

export function isValidCourseUrl(url: string): boolean {
  try { const u = new URL(url); return u.protocol === 'https:' && u.hostname === 'evadformacion.com'; }
  catch { return false; }
}
