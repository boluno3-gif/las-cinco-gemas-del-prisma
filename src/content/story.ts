// StoryRepository · guion de Valcreo (capítulo 6). Solo verbos del mundo
// fantástico; ninguna disciplina aparece antes de la revelación (cap. 6.3).
import type { ClassId } from './classes';
import { CLASS_IDS } from './classes';

export type EncounterId = 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'R6';
export type SkinId = 'a' | 'b' | 'final';
export type GemId = 'amber' | 'emerald' | 'turquoise' | 'ruby' | 'sapphire';

export interface SceneObject {
  id: string;
  classId: ClassId;
  encounterId: EncounterId;
  skin: SkinId;
  name: string;          // «Fragua»
  withName: string;      // «la fragua» (pistas de Lumi)
  instruction: string;   // una frase, acción del mundo
  did: string;           // «forjaste la llave» (motivos de S05)
  closing: string;       // frase de Lumi tras la resolución
}

export interface EncounterDefinition {
  id: EncounterId;
  place: string;
  gem: GemId | null;
  gemName: string;
  problem: string;
  scene: 'village' | 'river' | 'forest' | 'castle' | 'tower' | 'summit';
  objectIds: string[];
}

const O = (id: string, classId: ClassId, encounterId: EncounterId, skin: SkinId, name: string, withName: string,
  instruction: string, did: string, closing: string): SceneObject =>
  ({ id, classId, encounterId, skin, name, withName, instruction, did, closing });

export const OBJECTS: SceneObject[] = [
  // R1 Aldea de Brumahonda
  O('r1-libro', 'C01', 'R1', 'a', 'Libro de leyendas', 'el libro de leyendas',
    'Cuenta la leyenda eligiendo qué pasa en cada viñeta', 'contaste la leyenda de la plaza',
    '¡La leyenda corre de casa en casa! Los vecinos se atreven a salir.'),
  O('r1-panel', 'C04', 'R1', 'a', 'Panel de la puerta', 'el panel de la puerta',
    'Monta el panel para que los vecinos puedan abrir', 'montaste el panel de la puerta',
    '¡El vecino entiende el panel y la puerta se abre!'),
  O('r1-fragua', 'C07', 'R1', 'a', 'Fragua', 'la fragua',
    'Tornea la llave en el torno de la fragua', 'forjaste la llave',
    '¡La llave encaja! La aldea vuelve a abrirse.'),
  O('r1-campana', 'C10', 'R1', 'a', 'Campana de la plaza', 'la campana',
    'Prepara el pregón que haga salir a los vecinos', 'preparaste el pregón de la aldea',
    '¡La plaza se llena! Los vecinos salen a recibirte.'),
  // R2 Puente del río Cristal
  O('r2-mapa', 'C02', 'R2', 'a', 'Mapa del río', 'el mapa del río',
    'Planea un paso para cruzar y coger la gema', 'trazaste el paso sobre el río',
    '¡El camino funciona! Cruzamos el río sin mojarnos.'),
  O('r2-barca', 'C03', 'R2', 'a', 'Barca de runas', 'la barca de runas',
    'Ordena las runas para guiar la barca', 'guiaste la barca con runas',
    '¡La barca obedece a las runas y llega a la otra orilla!'),
  O('r2-botes', 'C05', 'R2', 'a', 'Botes de pintura mágica', 'los botes de pintura',
    'Pinta la pasarela escondida para que aparezca', 'pintaste la pasarela escondida',
    '¡La pasarela brilla y se vuelve sólida bajo tus pies!'),
  O('r2-cantera', 'C07', 'R2', 'b', 'Cantera', 'la cantera',
    'Tornea un pilar para el puente', 'tallaste el pilar del puente',
    '¡El pilar sostiene el puente! Ya podemos cruzar.'),
  // R3 Bosque del Guardián
  O('r3-pergamino', 'C01', 'R3', 'b', 'Pergamino antiguo', 'el pergamino',
    'Cuéntale su historia viñeta a viñeta', 'le contaste su historia al guardián',
    '¡El guardián recuerda para quién trabaja y sonríe!'),
  O('r3-runas', 'C03', 'R3', 'b', 'Runas de su pecho', 'las runas del guardián',
    'Ordena las runas para que camine hasta la gema', 'ordenaste las runas del guardián',
    '¡El guardián camina paso a paso hasta la gema!'),
  O('r3-estandarte', 'C06', 'R3', 'a', 'Estandarte en blanco', 'el estandarte en blanco',
    'Entinta un rostro amable que le dé confianza', 'entintaste un rostro amable',
    '¡El guardián ve un rostro amigo y te entrega la gema!'),
  O('r3-teatrillo', 'C08', 'R3', 'a', 'Teatrillo de sombras', 'el teatrillo de sombras',
    'Da vida a los gestos para enseñarle qué hacer', 'diste vida a los gestos del teatrillo',
    '¡El guardián imita tus gestos y recoge la gema!'),
  // R4 Castillo de Valcreo
  O('r4-estandartes', 'C05', 'R4', 'b', 'Estandartes grises', 'los estandartes',
    'Devuelve a los estandartes los colores del escudo', 'devolviste el color a los estandartes',
    '¡Los estandartes brillan y la guardia levanta la cabeza!'),
  O('r4-lienzo', 'C06', 'R4', 'b', 'Lienzo del rey', 'el lienzo del rey',
    'Entinta el rostro valiente del rey', 'entintaste el rostro del rey',
    '¡El rostro valiente del rey anima a toda la guardia!'),
  O('r4-lamparas', 'C09', 'R4', 'a', 'Lámparas apagadas', 'las lámparas',
    'Prepara en el caldero la luz de las lámparas', 'encendiste las lámparas del salón',
    '¡Las lámparas se encienden y el salón recupera su calor!'),
  O('r4-cuerno', 'C10', 'R4', 'b', 'Cuerno de la guardia', 'el cuerno de la guardia',
    'Prepara la proclama que reúna a la guardia', 'reuniste a la guardia con tu proclama',
    '¡La guardia forma ante el trono, lista para ayudar!'),
  // R5 Torre de Grisvald
  O('r5-muro', 'C02', 'R5', 'b', 'Muro de la torre', 'el muro de la torre',
    'Planea la subida y alcanza la gema', 'planeaste la subida por el muro',
    '¡Subimos por el muro y alcanzamos la cima!'),
  O('r5-atril', 'C04', 'R5', 'b', 'Atril del portal', 'el atril del portal',
    'Monta el panel para que el viajero cruce', 'montaste el panel del portal',
    '¡El viajero pulsa tu panel y el portal se abre!'),
  O('r5-botas', 'C08', 'R5', 'b', 'Botas saltarinas', 'las botas saltarinas',
    'Da vida al gran salto hasta el portal', 'diste vida al gran salto',
    '¡Qué salto! Llegamos al otro lado del portal.'),
  O('r5-cristal', 'C09', 'R5', 'b', 'Cristal del portal', 'el cristal del portal',
    'Prepara en el caldero la luz del portal', 'encendiste el portal con tu hechizo',
    '¡El portal se enciende con una luz fría y tranquila!'),
  // R6 Cima de la torre · golpe final (ambientación final de cada mecánica)
  O('f-C01', 'C01', 'R6', 'final', 'Libro del Prisma', 'el libro del Prisma', 'Cuenta la historia de Grisvald', 'contaste la historia de Grisvald', 'La Sombra se deshace en letras.'),
  O('f-C02', 'C02', 'R6', 'final', 'Mapa de la cima', 'el mapa de la cima', 'Coloca los muros para guiar la Sombra', 'guiaste la Sombra hasta el Prisma', 'La Sombra recorre tu camino y se disuelve.'),
  O('f-C03', 'C03', 'R6', 'final', 'Runas del pedestal', 'las runas del pedestal', 'Ordena las runas para despertar el pedestal', 'despertaste el pedestal con runas', 'La chispa recorre las runas y enciende el pedestal.'),
  O('f-C04', 'C04', 'R6', 'final', 'Atril de las gemas', 'el atril de las gemas', 'Monta el panel que restaura el Prisma', 'montaste el panel del Prisma', 'Al pulsar tu panel, las gemas se reconectan.'),
  O('f-C05', 'C05', 'R6', 'final', 'Pincel de luz', 'el pincel de luz', 'Pinta el Prisma para que brille sobre el cielo', 'pintaste el Prisma sobre el cielo', 'El color vuelve a todo el reino.'),
  O('f-C06', 'C06', 'R6', 'final', 'Retrato de Grisvald', 'el retrato de Grisvald', 'Entinta a Grisvald con un gesto amable', 'entintaste a Grisvald con un gesto amable', 'Grisvald sonríe y la Sombra se aclara.'),
  O('f-C07', 'C07', 'R6', 'final', 'Engarce de piedra', 'el engarce de piedra', 'Tornea el pedestal de las gemas', 'torneaste el pedestal de las gemas', 'El engarce sostiene las cinco gemas.'),
  O('f-C08', 'C08', 'R6', 'final', 'Danza de las gemas', 'la danza de las gemas', 'Da vida a la danza de las gemas', 'diste vida a la danza de las gemas', 'Las gemas danzan hasta su sitio.'),
  O('f-C09', 'C09', 'R6', 'final', 'Cristal de la Sombra', 'el cristal de la Sombra', 'Prepara en el caldero la luz final', 'preparaste la luz final', 'Carga, destello y calma barren la Sombra.'),
  O('f-C10', 'C10', 'R6', 'final', 'Cuerno del reino', 'el cuerno del reino', 'Elige la llamada que reúna a Valcreo', 'reuniste a todo Valcreo', 'Todo el reino acude y su voz devuelve la luz.'),
];

export const ENCOUNTERS: EncounterDefinition[] = [
  { id: 'R1', place: 'Aldea de Brumahonda', gem: 'amber', gemName: 'Gema Ámbar', scene: 'village',
    problem: 'La Bruma ha sellado la puerta y los vecinos se han encerrado asustados. La gema está en la plaza. Hay muchas formas de entrar: usa lo que quieras.',
    objectIds: ['r1-libro', 'r1-panel', 'r1-fragua', 'r1-campana'] },
  { id: 'R2', place: 'Puente del río Cristal', gem: 'emerald', gemName: 'Gema Esmeralda', scene: 'river',
    problem: 'El puente se ha hundido y la gema brilla en la otra orilla. ¿Cómo cruzamos?',
    objectIds: ['r2-mapa', 'r2-barca', 'r2-botes', 'r2-cantera'] },
  { id: 'R3', place: 'Bosque del Guardián', gem: 'turquoise', gemName: 'Gema Turquesa', scene: 'forest',
    problem: 'El guardián de piedra custodia la gema, pero ha olvidado para quién trabaja. ¿Cómo le ayudamos?',
    objectIds: ['r3-pergamino', 'r3-runas', 'r3-estandarte', 'r3-teatrillo'] },
  { id: 'R4', place: 'Castillo de Valcreo', gem: 'ruby', gemName: 'Gema Rubí', scene: 'castle',
    problem: 'El salón del trono está gris y la guardia no se atreve a moverse. La gema está en el trono. ¿Cómo devolvemos el ánimo al castillo?',
    objectIds: ['r4-estandartes', 'r4-lienzo', 'r4-lamparas', 'r4-cuerno'] },
  { id: 'R5', place: 'Torre de Grisvald', gem: 'sapphire', gemName: 'Gema Zafiro', scene: 'tower',
    problem: 'La última gema está al otro lado de un portal apagado en la cima. ¿Cómo lo atravesamos?',
    objectIds: ['r5-muro', 'r5-atril', 'r5-botas', 'r5-cristal'] },
  { id: 'R6', place: 'Cima de la torre', gem: null, gemName: 'Prisma', scene: 'summit',
    problem: 'Las gemas responden a tu forma de crear. ¿Cómo devolvemos la luz?', objectIds: [] },
];

export const GEM_ORDER: GemId[] = ['amber', 'emerald', 'turquoise', 'ruby', 'sapphire'];

/** Prólogo: las dos primeras líneas las dice el narrador y la última Lumi. «{nombre}» se sustituye por el alias del héroe. */
export const PROLOGUE = [
  'Esto es Valcreo. Todo lo que ves se crea gracias al Prisma.',
  'Pero el mago Grisvald olvidó cómo crear… y rompió el Prisma. Sus 5 gemas se perdieron por el reino.',
  '¡Hola, {nombre}! Soy Lumi. Recorre Valcreo, resuelve los problemas que encuentres y recupera las 5 gemas. ¡Hay muchas formas de hacerlo!',
];

export function getObject(id: string): SceneObject {
  const o = OBJECTS.find((x) => x.id === id);
  if (!o) throw new Error(`Objeto desconocido ${id}`);
  return o;
}

export function getEncounter(id: EncounterId): EncounterDefinition {
  return ENCOUNTERS.find((e) => e.id === id)!;
}

export function finalObjectFor(classId: ClassId): SceneObject {
  return getObject(`f-${classId}`);
}

/** validateBalance: cada clase aparece exactamente dos veces en R1–R5 y ninguna pareja se repite. */
export function validateBalance(): string[] {
  const errors: string[] = [];
  const count: Record<string, number> = {};
  const pairs = new Set<string>();
  for (const enc of ENCOUNTERS.slice(0, 5)) {
    const classes = enc.objectIds.map((id) => getObject(id).classId);
    if (new Set(classes).size !== 4) errors.push(`${enc.id} no tiene cuatro clases distintas`);
    for (const c of classes) count[c] = (count[c] ?? 0) + 1;
    for (let i = 0; i < classes.length; i++) for (let j = i + 1; j < classes.length; j++) {
      const key = [classes[i], classes[j]].sort().join('-');
      if (pairs.has(key)) errors.push(`La pareja ${key} coincide dos veces`);
      pairs.add(key);
    }
  }
  for (const c of CLASS_IDS) if (count[c] !== 2) errors.push(`${c} aparece ${count[c] ?? 0} veces`);
  for (const c of CLASS_IDS) if (!OBJECTS.find((o) => o.id === `f-${c}`)) errors.push(`Falta objeto final de ${c}`);
  return errors;
}

/** Palabras prohibidas durante el juego (cap. 6.3). */
export const FORBIDDEN_WORDS = ['programación', 'programar', 'código', 'web', 'app', 'interfaz', 'modelado', 'modelar',
  '3d', 'animación', 'animar', 'diseño', 'diseñar', 'diseña', 'ilustración', 'efectos visuales', 'vfx', 'marketing',
  'comunicación', 'guion', 'guión', 'narrativa', 'manga'];

export function findForbidden(text: string): string[] {
  const t = ` ${text.toLowerCase()} `;
  return FORBIDDEN_WORDS.filter((w) => new RegExp(`[^a-záéíóúñü]${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^a-záéíóúñü]`, 'i').test(t));
}
