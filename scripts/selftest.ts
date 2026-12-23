// Autotest de reglas (QA del capítulo 15): guion, catálogo, afinidad, recomendación,
// golpe final, QR y fórmulas de calidad puras de los minirretos. Sin DOM.
import { CLASS_IDS, CLASSES, type ClassId } from '../src/content/classes';
import { CATALOG, validateCatalog } from '../src/content/catalog';
import { ENCOUNTERS, OBJECTS, PROLOGUE, validateBalance, findForbidden } from '../src/content/story';
import { evaluate, precisionPoints, pointsFor, buildReasons, type Resolution } from '../src/domain/affinity';
import { buildFinalOffer } from '../src/domain/finalOffer';
import { candidateFor, listAll } from '../src/domain/catalogMatcher';
import { resolveTarget, renderQrSvg } from '../src/platform/qr';
import * as mg02 from '../src/games/mg02';
import * as mg03 from '../src/games/mg03';
import * as mg04 from '../src/games/mg04';
import * as mg07 from '../src/games/mg07';
import * as mg08 from '../src/games/mg08';
import * as mg09 from '../src/games/mg09';

let failed = 0, passed = 0;
function check(name: string, ok: boolean, detail = '') {
  if (ok) passed++; else { failed++; console.error(`✗ ${name}${detail ? ' — ' + detail : ''}`); }
}
const zero = () => Object.fromEntries(CLASS_IDS.map((c) => [c, 0])) as Record<ClassId, number>;
const res = (enc: Resolution['encounterId'], order: number, by: ClassId | 'lumi', quality = 50, assisted = false, objectId?: string): Resolution =>
  ({ encounterId: enc, order, by, quality, assisted, complete: true, objectId });

// ── Guion ──
check('equilibrio del guion', validateBalance().length === 0, validateBalance().join('; '));
const texts = [...PROLOGUE, ...ENCOUNTERS.flatMap((e) => [e.place, e.problem, e.gemName]), ...OBJECTS.flatMap((o) => [o.name, o.withName, o.instruction, o.closing])];
const bad = texts.filter((t) => findForbidden(t).length);
check('sin palabras prohibidas antes de S05', bad.length === 0, bad.join(' | '));
check('detector de palabras prohibidas', findForbidden('Un curso de Modelado 3D').length > 0 && findForbidden('Tornea la llave').length === 0);
check('20 objetos de encuentro + 10 finales', OBJECTS.length === 30);

// ── Catálogo y QR ──
check('29 fichas', CATALOG.length === 29);
check('catálogo válido', validateCatalog(CATALOG).length === 0, validateCatalog(CATALOG).join('; '));
for (const c of CATALOG) {
  const url = resolveTarget(c.id);
  check(`QR ${c.id}`, !!url && !!renderQrSvg(url));
}
check('QR rechaza URL ajena', renderQrSvg('https://example.com/') === null);

// ── Puntuación ──
check('precisión 100 → 3,0', precisionPoints(100, false) === 3);
check('precisión con ejemplo → 0', precisionPoints(100, true) === 0);
check('Lumi da 0 puntos', pointsFor(res('R1', 0, 'lumi')) === 0);
check('resuelto: 2 + precisión + 1', pointsFor(res('R1', 0, 'C07', 55)) === 4.7);
const perfect: Resolution = { ...res('R1', 0, 'C07', 100), seconds: 30, tries: 0 };
check('perfecto, rápido y a la primera → 8', pointsFor(perfect) === 8, String(pointsFor(perfect)));
check('más lento puntúa menos', pointsFor({ ...perfect, seconds: 80 }) === 7.5 && pointsFor({ ...perfect, seconds: 200 }) === 7);
check('más intentos puntúan menos', pointsFor({ ...perfect, tries: 1 }) === 7.5 && pointsFor({ ...perfect, tries: 4 }) === 7);
const unsolved: Resolution = { ...perfect, quality: 30, complete: false };
check('sin resolver puntúa menos y no gana por rapidez', pointsFor(unsolved) === 2.9, String(pointsFor(unsolved)));
check('fallar nunca resta', pointsFor({ ...unsolved, quality: 0 }) === 2);

// Ejemplo del documento: Escultor 14,1 · Samurái 7,8 · Titiritero 5,0 → I05.
const scores = { ...zero(), C07: 14.1, C06: 7.8, C08: 5.0 };
const rec = candidateFor('C07', scores, 'C06');
check('ejemplo Escultor → I05', rec?.course.id === 'I05', rec?.course.id);
const fits = listAll(scores, ['C07'], 'all').filter((l) => l.fits).map((l) => l.course.id);
check('«Encaja contigo» incluye B04, B08 y M04', ['B04', 'B08', 'M04'].every((id) => fits.includes(id)), fits.join(','));
check('el curso recomendado nunca es Kids', CLASS_IDS.every((c) => candidateFor(c, { ...zero(), [c]: 9 }, null)?.course.category !== 'kids'));
check('cada clase tiene recomendación', CLASS_IDS.every((c) => !!candidateFor(c, { ...zero(), [c]: 9 }, null)));
check('filtro Kids', listAll(scores, ['C07'], 'kids').every((l) => l.course.category === 'kids'));

// Explorador, empate y clase.
check('Explorador si resuelve menos de 2', evaluate([res('R1', 0, 'C01'), res('R2', 1, 'lumi'), res('R3', 2, 'lumi')]).outcome.kind === 'explorer');
check('todo con Lumi → Explorador', evaluate(['R1', 'R2', 'R3', 'R4', 'R5'].map((e, i) => res(e as Resolution['encounterId'], i, 'lumi'))).outcome.kind === 'explorer');
const tie = evaluate([res('R1', 0, 'C01', 50), res('R2', 1, 'C02', 50)]);
check('desempate por la usada más recientemente', tie.outcome.kind === 'class' && tie.outcome.main === 'C02');
const main = evaluate([res('R1', 0, 'C07', 90), res('R2', 1, 'C07', 80), res('R3', 2, 'C06', 40), res('R4', 3, 'C08', 0)]);
check('clase principal y secundaria', main.outcome.kind === 'class' && main.outcome.main === 'C07' && main.outcome.secondary === 'C06');
check('un solo resultado por encuentro', evaluate([res('R1', 0, 'C01', 100), res('R1', 0, 'C02', 100), res('R2', 1, 'C03', 0)]).scores.C02 === 0);
const reasons = buildReasons('C07', [res('R1', 0, 'C07', 90, false, 'r1-fragua'), res('R2', 1, 'C07', 50, false, 'r2-cantera')], (id) => OBJECTS.find((o) => o.id === id)!.did);
check('motivos de S05', !!reasons && reasons.startsWith('Forjaste la llave') && reasons.includes('precisión'), reasons ?? '');

// Golpe final.
const offer = buildFinalOffer([res('R1', 0, 'C07', 90), res('R2', 1, 'C06', 10), res('R3', 2, 'C08', 0), res('R4', 3, 'C01', 0)], [], 42);
check('golpe final: tres clases con más puntos', offer.classes.length === 3 && ['C07', 'C06', 'C08'].every((c) => offer.classes.includes(c as ClassId)) || ['C07', 'C06'].every((c) => offer.classes.includes(c as ClassId)), offer.classes.join(','));
check('golpe final determinista por semilla', buildFinalOffer([], [], 7).classes.join() === buildFinalOffer([], [], 7).classes.join());
const none = buildFinalOffer([], ['C05'], 9);
check('sin resolver: «Probemos algo distinto»', none.noneSolved && new Set(none.classes).size === 3);
check('textos de revelación completos', CLASS_IDS.every((c) => CLASSES[c].revelation && CLASSES[c].chose && CLASSES[c].discipline));

// ── Minirretos: fórmulas puras ──
for (const skin of ['a', 'b', 'final'] as const) {
  const lv = mg02.LEVELS[skin];
  const pl: mg02.Placement = new Map(lv.solution.map((s) => [`${s.at[0]},${s.at[1]}`, s.kind]));
  check(`MG02 ${skin}: solución da 100`, mg02.qualityOf(lv, pl) === 100, String(mg02.qualityOf(lv, pl)));
  check(`MG02 ${skin}: vacío no llega`, !mg02.simulate(lv, new Map()).reached);
  const l3 = mg03.LEVELS[skin];
  const opt = mg03.optimal(l3);
  check(`MG03 ${skin}: solución ≤ 6 runas`, !!opt && opt.len <= 6);
  if (opt) check(`MG03 ${skin}: óptima da 100`, mg03.qualityOf(l3, opt.example) === 100, String(mg03.qualityOf(l3, opt.example)));
  const s4 = mg04.SKINS[skin];
  const p = mg04.idealPoint(s4);
  const st: mg04.State = { boton: { kind: 'boton', choice: 0, x: p.x, y: p.y }, cartel: { kind: 'cartel', choice: 0, x: p.x, y: p.y - 60 }, icono: { kind: 'icono', choice: 0, x: p.x, y: p.y - 30 } };
  check(`MG04 ${skin}: panel ideal da 100`, mg04.qualityOf(s4, st) === 100);
  check(`MG04 ${skin}: panel vacío da 0`, mg04.qualityOf(s4, {}) === 0);
  const ref = mg07.referenceProfile(skin);
  check(`MG07 ${skin}: perfil exacto da 100`, Math.round(mg07.scoreLathe(ref, ref)) === 100);
  const sk9 = mg09.MG09_SKINS[skin];
  check(`MG09 ${skin}: hechizo exacto da 100`, mg09.scoreMg09(sk9.target, sk9.target, sk9.T, sk9.T) === 100);
}
check('MG08 perfecto da 100', mg08.scoreMg08([0, 1, 2], 0.42, 0.7, true) === 100);
check('MG08 vacío no da 100', mg08.scoreMg08([null, null, null], 0.33, 0.66, false) < 50);

console.log(`\n${passed} comprobaciones correctas, ${failed} fallidas.`);
if (failed) (globalThis as unknown as { process: { exit(n: number): void } }).process.exit(1);
