// AppBootstrap + ScreenController (capítulos 3, 4, 7, 14 y 16).
// Máquina de estados B00 → S00 → S01 → S02 → S03 (R1–R5) → S04 → S05 → S06 → R00,
// con E00 (no disponible) y M00 (modo operador). Todo el texto funcional va en DOM.
import './styles.css';
import evadLogo from './assets/evad-logo-letras.png';
import { CLASSES, CLASS_IDS, type ClassId } from './content/classes';
import { CATALOG, CATEGORY_LABEL, CATALOG_META, validateCatalog, type CourseDefinition } from './content/catalog';
import { ENCOUNTERS, GEM_ORDER, PROLOGUE, OBJECTS, getObject, getEncounter, finalObjectFor, validateBalance, findForbidden,
  type EncounterId, type SceneObject } from './content/story';
import { makeRng, rotated, hashString } from './domain/rng';
import { evaluate, buildReasons, type Resolution, type AffinityResult } from './domain/affinity';
import { buildFinalOffer } from './domain/finalOffer';
import { candidateFor, listAll, affinityOf, type ListFilter, type Recommendation } from './domain/catalogMatcher';
import { SessionClock, IdleMonitor, type IdlePolicy } from './domain/clock';
import { resolveTarget, renderQrSvg } from './platform/qr';
import { audio, type MusicId, type SfxId } from './audio/audio';
import { HEROES, drawHeroHD, heroShadow, drawHeroBust, drawClassAccessory, drawLumi, drawGem, drawPrism, drawEmblem, drawObjectIcon, drawGrisvald, type HeroLook } from './art/sprites';
import { renderScene, renderAttract, renderFrame, drawSceneBase, SCENE_W, SCENE_H, TALL_W, TALL_H, type SceneKey, type SceneState } from './art/scenes';
import { installUiArt, drawSpeaker, pixelText } from './art/ui';
import { renderWorld, stopX, startX, gemOnScreen, VIEW_W, VIEW_H, type WorldState } from './art/world';
import { makeCanvas, PAL, rect, poly } from './art/pixel';
import { REGISTRY, validateCoverage } from './games/registry';
import type { MiniGame, GameEnv } from './games/types';

// ───────────────────────────── Tipos y estado ─────────────────────────────
interface HostBridge {
  getBuildInfo(): Promise<{ app: string; electron?: string; host?: string }>;
  getSettings(): Promise<Partial<Settings> | null>;
  saveSettings(s: Settings): Promise<unknown>;
  exportSummary(text: string): Promise<unknown>;
  onOperator(cb: () => void): void;
}
declare global { interface Window { evadHost?: HostBridge } }
const host = window.evadHost;

interface Settings {
  largeText: boolean; reducedMotion: boolean; visualHelp: boolean; assistedStroke: boolean;
  safetyMinutes: number; volume: number;
}
const DEFAULT_SETTINGS: Settings = { largeText: false, reducedMotion: false, visualHelp: true, assistedStroke: false, safetyMinutes: 0, volume: 0.8 };
let settings: Settings = { ...DEFAULT_SETTINGS };

type ScreenId = 'B00' | 'S00' | 'S01' | 'S02' | 'S03' | 'S04' | 'S05' | 'S06' | 'E00' | 'M00';

/** activeMs/shownAt: tiempo con el minirreto abierto; previews/resets: para contar intentos. */
interface GameSlot { game: MiniGame | null; assisted: boolean; failed: boolean; activeMs: number; shownAt: number | null; previews: number; resets: number }

interface Session {
  token: number;
  seed: number;
  hero: HeroLook;
  sound: boolean;
  demo: boolean;
  demoReturn?: () => void;
  startedAt: number;
  encIndex: number;                 // 0..5 (5 = R6)
  resolutions: Resolution[];
  tried: Set<string>;
  triedClasses: ClassId[];
  games: Map<string, GameSlot>;
  finalClasses: ClassId[];
  noneSolved: boolean;
  reachedResult: boolean;
  result: ResultData | null;
  selectedCourseId: string | null;
  worldX?: number;                  // posición del héroe en el mundo (px de arte)
}

interface ResultData {
  aff: AffinityResult;
  mainClasses: ClassId[];
  rec: Recommendation | null;
  otherId?: string;
}

const stage = document.getElementById('stage') as HTMLElement;
const clock = new SessionClock();
let screen: ScreenId = 'B00';
let session: Session | null = null;
let tokenSeq = 1;
let prefSound = false;              // preferencia elegida en S00 antes de Comenzar
let disposers: (() => void)[] = [];
let incidents: string[] = [];
let buildInfo = { app: '1.0.0', electron: '', host: 'navegador' };
let maintenance = false;

// ───────────────────────────── Contadores agregados ─────────────────────────────
interface Counters {
  started: number; reachedResult: number; kids: number; incidents: number;
  abandon: Record<string, number>; help: Record<string, number>; example: Record<string, number>;
  resolvedBy: Record<string, number>; tried: Record<string, number>; classShown: Record<string, number>; courseSelected: Record<string, number>;
}
const emptyCounters = (): Counters => ({ started: 0, reachedResult: 0, kids: 0, incidents: 0, abandon: {}, help: {}, example: {}, resolvedBy: {}, tried: {}, classShown: {}, courseSelected: {} });
let counters: Counters = loadCounters();
function loadCounters(): Counters {
  try { return { ...emptyCounters(), ...JSON.parse(localStorage.getItem('evad.counters.v1') ?? '{}') }; } catch { return emptyCounters(); }
}
function saveCounters() { try { localStorage.setItem('evad.counters.v1', JSON.stringify(counters)); } catch { /* sin almacenamiento */ } }
function count(map: keyof Counters | Record<string, number>, key?: string) {
  if (session?.demo) return;
  if (typeof map === 'string') { (counters[map] as number)++; }
  else if (key) map[key] = (map[key] ?? 0) + 1;
  saveCounters();
}
function incident(text: string) {
  incidents.push(`${new Date().toISOString().slice(11, 19)} ${text}`);
  if (incidents.length > 50) incidents.shift();
  counters.incidents++; saveCounters();
}

// ───────────────────────────── Utilidades DOM ─────────────────────────────
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string, attrs: Record<string, string> = {}): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}

/** Botón con un único sonido por activación y protección contra doble toque. */
function button(label: string, cls: string, onClick: () => void, sfx: SfxId | null = 'UI_PRESS', aria?: string): HTMLButtonElement {
  const b = el('button', cls, label, { type: 'button' });
  if (aria) b.setAttribute('aria-label', aria);
  let last = 0;
  b.addEventListener('click', () => {
    const now = performance.now();
    if (now - last < 300 || b.disabled) return;
    last = now;
    if (sfx) sfxPlay(sfx);
    b.classList.add('flash');
    window.setTimeout(() => b.classList.remove('flash'), 120);
    onClick();
  });
  return b;
}

/** Sustituye la etiqueta visible por texto en píxeles; el nombre accesible no cambia. */
function pixelLabel(b: HTMLButtonElement, text: string, scale: number, fg = '#211533', shadow = '#C07A30'): HTMLButtonElement {
  const src = pixelText(text, fg, shadow, true);
  src.classList.add('pix', 'pix-label');
  src.style.width = `${src.width * scale}px`;
  src.style.height = `${src.height * scale}px`;
  src.setAttribute('aria-hidden', 'true');
  b.setAttribute('aria-label', text);
  b.textContent = '';
  b.appendChild(src);
  return b;
}

function sfxPlay(id: SfxId, payload: { gemIndex?: number } = {}) { if (session?.sound) audio.play(id, payload); }

function pixCanvas(w: number, h: number, cssW: number, cssH: number): HTMLCanvasElement {
  const c = makeCanvas(w, h);
  c.classList.add('pix');
  c.style.width = `${cssW}px`;
  c.style.height = `${cssH}px`;
  return c;
}

function lumiFace(size = 48): HTMLCanvasElement {
  const c = pixCanvas(24, 24, size, size);
  drawLumi(c.getContext('2d')!, 12, 12, 0, 'curiosa', 1);
  return c;
}

function lumiBubble(text: string, cls = 'lumi', who = 'Lumi'): HTMLElement {
  const b = el('div', cls, undefined, { role: 'status' });
  if (who === 'Lumi') b.appendChild(lumiFace());
  const p = el('div');
  p.appendChild(el('span', 'who', `${who}:`));
  p.appendChild(document.createTextNode(' ' + text));
  b.appendChild(p);
  return b;
}

/** Ejecuta fn más tarde solo si la sesión sigue siendo la misma (R00 invalida el token). */
function later(fn: () => void, ms: number) {
  const tok = session?.token ?? 0;
  const id = window.setTimeout(() => { if ((session?.token ?? 0) === tok) fn(); }, ms);
  disposers.push(() => window.clearTimeout(id));
}

function wait(ms: number, signal: { skipped: boolean }): Promise<void> {
  return new Promise((res) => {
    if (signal.skipped || settings.reducedMotion) return res();
    const start = performance.now();
    const tick = () => (signal.skipped || performance.now() - start >= ms ? res() : requestAnimationFrame(tick));
    requestAnimationFrame(tick);
  });
}

function stageScale(): number { return stage.getBoundingClientRect().width / 540 || 1; }
function stagePos(e: Element) {
  const s = stageScale(), r = e.getBoundingClientRect(), sr = stage.getBoundingClientRect();
  return { x: (r.left - sr.left) / s, y: (r.top - sr.top) / s, w: r.width / s, h: r.height / s };
}

// ───────────────────────────── Escalado del escenario ─────────────────────────────
function fit() {
  const s = Math.min(window.innerWidth / 540, window.innerHeight / 960);
  stage.style.transform = `scale(${s})`;
}
window.addEventListener('resize', fit);

// ───────────────────────────── Inactividad ─────────────────────────────
let idleUi: HTMLElement | null = null;
const idle = new IdleMonitor(clock,
  (remaining) => showIdleWarning(remaining),
  (remaining) => { const n = idleUi?.querySelector('.count, .n'); if (n) n.textContent = String(remaining); },
  () => { audio.play('IDLE_NOTICE'); cleanup('inactividad'); });

function idlePolicyFor(s: ScreenId): IdlePolicy {
  if (['S01', 'S02', 'S03', 'S04', 'S05'].includes(s)) return { warnAt: 30000, expireAt: 40000 };
  if (s === 'S06') return { warnAt: 60000, expireAt: 75000 };
  return null;
}

function showIdleWarning(remaining: number) {
  hideIdleWarning();
  sfxPlay('IDLE_NOTICE');
  if (session?.sound) audio.setDuck('idle', true);
  if (screen === 'S06') {
    idleUi = el('div', 'banner', undefined, { role: 'alert' });
    idleUi.append('¿Has terminado? Volvemos al inicio en ', el('b', 'n', String(remaining)), ' s');
    stage.appendChild(idleUi);
    return;
  }
  idleUi = el('div', 'overlay');
  const d = el('div', 'dialog warn', undefined, { role: 'alertdialog', 'aria-modal': 'true', 'aria-label': '¿Sigues ahí?' });
  d.append(el('h2', '', '¿Sigues ahí?'), el('div', 'count', String(remaining)), el('div', 'body', 'Si no tocas nada, volveremos al inicio.'));
  const seguir = button('Seguir', 'btn primary', () => activity(), 'UI_CONFIRM');
  d.appendChild(seguir);
  idleUi.appendChild(d);
  stage.appendChild(idleUi);
  seguir.focus();
}

function hideIdleWarning() {
  if (idleUi) { idleUi.remove(); idleUi = null; audio.setDuck('idle', false); }
}

/** Actividad válida: toque en control, objeto o gesto de pieza; selección por teclado. */
function activity() {
  idle.registerActivity();
  hideIdleWarning();
}

stage.addEventListener('pointerdown', (e) => {
  // La limpieza por inactividad tiene prioridad sobre un toque simultáneo.
  if (idle.check()) { e.stopPropagation(); e.preventDefault(); return; }
  const t = e.target as Element;
  if (t.closest('button:not([disabled]), [data-activity], .mg-root, .obj')) activity();
}, true);
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.shiftKey && (e.key === 'O' || e.key === 'o') && !host) { e.preventDefault(); openOperator(); return; }
  if (['Enter', ' ', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
    if (idle.check()) { e.preventDefault(); return; }
    activity();
  }
}, true);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) audio.onHiddenOrDeviceLost();
  else { idle.check(); checkSafetyLimit(); if (session?.sound) audio.enterScreen(musicFor(screen)); }
});
window.addEventListener('focus', () => idle.check());

function checkSafetyLimit() {
  if (!session || session.demo || !settings.safetyMinutes) return;
  if (clock.now() - session.startedAt > settings.safetyMinutes * 60000) { audio.play('IDLE_NOTICE'); cleanup('límite de seguridad'); }
}
window.setInterval(checkSafetyLimit, 1000);

// ───────────────────────────── Montaje de pantallas ─────────────────────────────
function musicFor(s: ScreenId): MusicId {
  if (s === 'S01' || s === 'S02') return 'MUS01';
  if (s === 'S03') return (session?.encIndex ?? 0) < 3 ? 'MUS02' : 'MUS03';
  if (s === 'S04') return 'MUS04';
  if (s === 'S06') return 'MUS05';
  return null;
}

function gemsCollected(): number {
  if (!session) return 0;
  return new Set(session.resolutions.filter((r) => r.encounterId !== 'R6').map((r) => r.encounterId)).size;
}

function mount(id: ScreenId, build: (root: HTMLElement) => void) {
  for (const d of disposers) { try { d(); } catch { /* ya liberado */ } }
  disposers = [];
  hideIdleWarning();
  stage.innerHTML = '';
  screen = id;
  const root = el('section', 'screen', undefined, { 'data-screen': id });
  stage.appendChild(root);
  if (id !== 'S00' && id !== 'E00') {
    const bg = pixCanvas(TALL_W, TALL_H, 540, 960);
    bg.classList.add('backdrop');
    bg.setAttribute('aria-hidden', 'true');
    renderFrame(bg);
    root.appendChild(bg);
  }
  if (session?.demo) stage.appendChild(el('div', 'demo-flag', 'MODO DEMO · sin contadores'));
  idle.arm(session?.demo ? null : idlePolicyFor(id));
  if (session) audio.enterScreen(musicFor(id), gemsCollected());
  build(root);
}

function applySettings() {
  stage.classList.toggle('large-text', settings.largeText);
  stage.classList.toggle('reduced', settings.reducedMotion);
  audio.setVolume(settings.volume);
}

// Cabecera común de S01–S05: marca, «Sonido» y «Salir».
function header(root: HTMLElement, withExit = true) {
  const hd = el('header', 'zone z-header');
  hd.appendChild(brand());
  const ctr = el('div', 'hdr-controls');
  ctr.appendChild(soundToggle());
  if (withExit) ctr.appendChild(button('Salir', 'ctl', () => openExitDialog(), 'UI_OPEN'));
  hd.appendChild(ctr);
  root.appendChild(hd);
}

/** Logotipo compacto en placa violeta tallada. */
function brand(): HTMLElement {
  const b = el('div', 'brand', undefined, { role: 'img', 'aria-label': 'EVAD · Escuela Superior de Videojuegos y Arte Digital' });
  const img = el('img', 'brand-logo', undefined, { src: evadLogo, alt: '', draggable: 'false' });
  b.appendChild(img);
  return b;
}

function soundToggle(): HTMLButtonElement {
  const on = () => (session ? session.sound : prefSound);
  const b = el('button', 'ctl ctl-sound', '', { type: 'button' });
  const icon = pixCanvas(12, 12, 36, 36);
  const label = el('span', 'ctl-label');
  b.append(icon, label);
  const paint = () => {
    const unavailable = !audio.available;
    label.textContent = unavailable ? 'Sin audio' : on() ? 'Sonido' : 'Sin sonido';
    drawSpeaker(icon.getContext('2d')!, on() && !unavailable);
    b.setAttribute('aria-label', unavailable ? 'Sonido no disponible' : on() ? 'Sonido activado' : 'Sonido silenciado');
    b.setAttribute('aria-pressed', String(on() && !unavailable));
  };
  b.addEventListener('click', () => {
    const want = !on();
    if (want && !audio.unlockFromGesture()) { paint(); return; }
    if (session) {
      session.sound = want;
      audio.setMuted(!want);
      if (want) { audio.play('AUDIO_ON'); audio.enterScreen(musicFor(screen), gemsCollected()); }
    } else {
      prefSound = want; // S00: prepara el audio de la sesión siguiente sin reproducir nada
    }
    paint();
  });
  paint();
  return b;
}

function openExitDialog() {
  const ov = el('div', 'overlay');
  const d = el('div', 'dialog', undefined, { role: 'dialog', 'aria-modal': 'true', 'aria-label': '¿Terminar esta aventura?' });
  d.appendChild(el('h2', '', '¿Terminar esta aventura?'));
  const row = el('div', 'mg-row mg-center');
  const seguir = button('Seguir', 'btn primary grow', () => ov.remove(), 'UI_BACK');
  row.append(seguir, button('Terminar', 'btn grow', () => { ov.remove(); cleanup('salida'); }, 'UI_PRESS'));
  d.appendChild(row);
  ov.appendChild(d);
  stage.appendChild(ov);
  seguir.focus();
}

// ───────────────────────────── Progreso: «N / 6 · LUGAR» + cinturón de gemas ─────────────────────────────
function belt(root: HTMLElement, place: string, current: number | null, step: string | null = null) {
  const z = el('div', 'zone z-belt');
  const label = el('div', 'step-label');
  if (step) label.appendChild(el('b', '', step));
  label.appendChild(el('span', '', place.toUpperCase()));
  z.appendChild(label);
  const b = el('div', 'belt', undefined, { 'aria-label': `Gemas recuperadas: ${gemsCollected()} de 5` });
  GEM_ORDER.forEach((g, i) => {
    const got = !!session?.resolutions.some((r) => r.encounterId === ENCOUNTERS[i].id);
    const c = pixCanvas(16, 16, 32, 32);
    c.dataset.gem = String(i);
    if (current === i && !got) c.classList.add('now');
    drawGem(c.getContext('2d')!, g, 8, 8, 6, !got);
    if (got) c.classList.add('lit');
    b.appendChild(c);
  });
  const prism = pixCanvas(16, 16, 32, 32);
  prism.classList.add('prism-node');
  const whole = !!session?.reachedResult;
  if (current === 5 || whole) prism.classList.add(whole ? 'lit' : 'now');
  drawPrism(prism.getContext('2d')!, 8, 8, 6, whole ? 'whole' : 'broken');
  b.appendChild(prism);
  z.appendChild(b);
  root.appendChild(z);
  return b;
}

function refreshBelt(beltEl: HTMLElement) {
  beltEl.querySelectorAll('canvas[data-gem]').forEach((c) => {
    const i = Number((c as HTMLCanvasElement).dataset.gem);
    const got = !!session?.resolutions.some((r) => r.encounterId === ENCOUNTERS[i].id);
    const ctx = (c as HTMLCanvasElement).getContext('2d')!;
    ctx.clearRect(0, 0, 16, 16);
    drawGem(ctx, GEM_ORDER[i], 8, 8, 6, !got);
    c.classList.toggle('lit', got);
    if (got) c.classList.remove('now');
  });
}

// ───────────────────────────── Vista de escena ─────────────────────────────
class SceneView {
  canvas = pixCanvas(SCENE_W, SCENE_H, 492, 360);
  mist = 1;
  st: SceneState;
  overlay: ((ctx: CanvasRenderingContext2D, t: number) => void) | null = null;
  t = 0;
  private timer: number | undefined;
  constructor(public key: SceneKey, st: SceneState) {
    this.canvas.classList.add('scene-canvas');
    this.st = { ...st, reducedMotion: settings.reducedMotion };
    this.draw();
    if (!settings.reducedMotion) this.timer = window.setInterval(() => { this.t += 0.1; this.draw(); }, 100);
    disposers.push(() => this.destroy());
  }
  draw() {
    renderScene(this.canvas, this.key, this.mist, { ...this.st, t: this.t });
    if (this.overlay) this.overlay(this.canvas.getContext('2d')!, this.t);
  }
  set(st: Partial<SceneState>) { Object.assign(this.st, st); this.draw(); }
  destroy() { if (this.timer !== undefined) window.clearInterval(this.timer); this.timer = undefined; }
}

// ───────────────────────────── B00 · Arranque y validación ─────────────────────────────
function bootValidate(): string[] {
  const errors: string[] = [];
  errors.push(...validateCatalog(CATALOG));
  errors.push(...validateBalance());
  errors.push(...validateCoverage());
  const texts: string[] = [...PROLOGUE];
  for (const e of ENCOUNTERS) texts.push(e.place, e.problem, e.gemName);
  for (const o of OBJECTS) texts.push(o.name, o.withName, o.instruction, o.closing);
  for (const c of CLASS_IDS) texts.push(CLASSES[c].name);
  for (const t of texts) { const bad = findForbidden(t); if (bad.length) errors.push(`Palabra no permitida (${bad.join(', ')}) en «${t}»`); }
  for (const c of CATALOG) {
    const url = resolveTarget(c.id);
    if (!url || !renderQrSvg(url)) errors.push(`QR no disponible para ${c.id}`);
  }
  return errors;
}

async function boot() {
  installUiArt();
  fit();
  try {
    const s = host ? await host.getSettings() : JSON.parse(localStorage.getItem('evad.settings.v1') ?? 'null');
    if (s) settings = { ...DEFAULT_SETTINGS, ...s };
  } catch { incident('Ajustes de instalación ilegibles: se usan los de fábrica'); }
  try { if (host) buildInfo = { ...buildInfo, ...(await host.getBuildInfo()) }; } catch { /* sin host */ }
  host?.onOperator(() => openOperator());
  applySettings();
  const errors = bootValidate();
  if (errors.length) { errors.forEach((e) => incident(e)); showE00(); return; }
  const demo = new URLSearchParams(location.search).get('demo');
  if (demo && !host) { startDemo(demo as EncounterId); return; }
  showS00();
}

function showE00() {
  session = null;
  mount('E00', (root) => {
    const box = el('div', 'e00');
    const c = pixCanvas(48, 48, 144, 144);
    drawPrism(c.getContext('2d')!, 24, 24, 16, 'broken');
    box.append(c, el('div', 'title', 'Volvemos enseguida'), el('div', 'subtitle', 'El tótem no está disponible ahora mismo. Avisa al personal de EVAD.'));
    root.appendChild(box);
  });
}

// ───────────────────────────── S00 · Atracción ─────────────────────────────
function showS00() {
  if (maintenance) return;
  session = null;
  mount('S00', (root) => {
    const bg = pixCanvas(TALL_W, TALL_H, 540, 960);
    bg.classList.add('backdrop');
    bg.setAttribute('aria-hidden', 'true');
    root.appendChild(bg);
    let t = 0;
    const draw = () => renderAttract(bg, t, settings.reducedMotion, HEROES[0], HEROES[1]);
    draw();
    if (!settings.reducedMotion) {
      const id = window.setInterval(() => { t += 0.125; draw(); }, 125); // el bucle visual no genera actividad
      disposers.push(() => window.clearInterval(id));
    }
    const hd = el('header', 'zone z-header');
    hd.appendChild(brand());
    const ctr = el('div', 'hdr-controls');
    ctr.appendChild(soundToggle());
    hd.appendChild(ctr);
    root.appendChild(hd);
    const title = el('h1', 'title-banner attract-title', undefined, { 'aria-label': 'Recupera las gemas del Prisma' });
    const lines = el('span', 'pix-lines', undefined, { 'aria-hidden': 'true' });
    for (const line of ['Recupera las gemas', 'del Prisma']) {
      const c = pixelText(line, '#211533', '#C89557', true);
      c.classList.add('pix', 'pix-label');
      c.style.width = `${c.width * 3}px`;
      c.style.height = `${c.height * 3}px`;
      lines.appendChild(c);
    }
    title.appendChild(lines);
    root.appendChild(title);
    const ui = el('div', 'attract-ui');
    let starting = false;
    const go = pixelLabel(el('button', 'btn primary cta', 'Comenzar', { type: 'button' }), 'Comenzar', 4);
    go.addEventListener('click', () => {
      if (starting) return; // un doble toque no crea dos sesiones
      starting = true;
      startSession();
    });
    ui.appendChild(go);
    root.appendChild(ui);
    go.focus({ focusVisible: false } as FocusOptions); // foco listo para teclado, sin anillo hasta usarlo
  });
}

function startSession(demo = false) {
  const token = ++tokenSeq;
  const seed = (hashString(`${Date.now()}-${Math.random()}-${token}`) >>> 0) || 1;
  if (prefSound) audio.unlockFromGesture();
  audio.beginSession(token, prefSound && audio.available);
  audio.setMuted(!(prefSound && audio.available));
  session = {
    token, seed, hero: HEROES[0], sound: prefSound && audio.available, demo, startedAt: clock.now(), encIndex: 0,
    resolutions: [], tried: new Set(), triedClasses: [], games: new Map(), finalClasses: [], noneSolved: false,
    reachedResult: false, result: null, selectedCourseId: null,
  };
  if (!demo) { count('started'); sfxPlay('UI_CONFIRM'); showS01(); }
}

// ───────────────────────────── S01 · Elige tu héroe ─────────────────────────────
function showS01() {
  mount('S01', (root) => {
    header(root);
    belt(root, 'Elige tu héroe', null, 'Prólogo');
    const st = el('div', 'hero-stage');
    st.appendChild(el('h1', 'title-banner', 'Elige tu héroe'));
    // Ventana del héroe: retrato de cuerpo entero en el salón y nombre de aventura.
    const win = el('div', 'hero-window');
    const portrait = pixCanvas(100, 120, 200, 240);
    portrait.classList.add('hero-portrait');
    const info = el('div', 'hero-info');
    const alias = el('div', 'alias', '', { 'aria-live': 'polite' });
    info.append(alias);
    win.append(portrait, info);
    let greetTimer: number | undefined;
    const room = makeCanvas(SCENE_W, SCENE_H);
    drawSceneBase(room.getContext('2d')!, 'hall', { reducedMotion: true });
    const paint = (pose: 'idle' | 'cheer') => {
      const ctx = portrait.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(room, 70, 20, 100, 120, 0, 0, 100, 120);
      // repisa de hierba bajo los pies
      rect(ctx, 14, 104, 72, 16, '#3F8A4E'); rect(ctx, 14, 104, 72, 2, '#7CC46F'); rect(ctx, 14, 112, 72, 8, '#5E4686');
      for (let i = 0; i < 6; i++) { rect(ctx, 18 + i * 12, 102, 2, 2, i % 2 ? '#F7A8D0' : '#C99AF0'); }
      heroShadow(ctx, 22, 21, 2);
      drawHeroHD(ctx, session!.hero, 22, 21, 2, pose === 'cheer' ? 'cheer' : 'idle');
      alias.textContent = session!.hero.alias;
    };
    paint('idle');
    st.appendChild(win);
    st.appendChild(el('div', 'section-label', 'Tu avatar'));
    const grid = el('div', 'heroes', undefined, { role: 'radiogroup', 'aria-label': 'Apariencias' });
    const thumbs: HTMLButtonElement[] = [];
    HEROES.forEach((look) => {
      const b = el('button', 'hero-thumb', undefined, { type: 'button', role: 'radio', 'aria-label': look.alias, 'aria-checked': String(look === session!.hero) });
      const c = pixCanvas(24, 24, 60, 60);
      const cx = c.getContext('2d')!;
      rect(cx, 0, 0, 24, 24, '#3A2766'); rect(cx, 0, 16, 24, 8, '#4A3482');
      drawHeroBust(cx, look, 0, 1, 1);
      b.appendChild(c);
      b.addEventListener('click', () => {
        const changed = session!.hero !== look;
        session!.hero = look;
        thumbs.forEach((t, i) => t.setAttribute('aria-checked', String(HEROES[i] === look)));
        sfxPlay(changed ? 'UI_SELECT' : 'UI_SELECT_SOFT');
        window.clearTimeout(greetTimer);
        if (settings.reducedMotion) { paint('idle'); return; }
        paint('cheer');
        greetTimer = window.setTimeout(() => paint('idle'), 500);
      });
      thumbs.push(b);
      grid.appendChild(b);
    });
    disposers.push(() => window.clearTimeout(greetTimer));
    st.appendChild(grid);
    root.appendChild(st);
    const act = el('div', 'zone z-actions center actions-raised');
    let leaving = false;
    act.appendChild(pixelLabel(button('Continuar', 'btn primary cta', () => {
      if (leaving) return;
      leaving = true;
      showVeil(['¡Que comience', 'la búsqueda!'], 1000, () => showS02());
    }, 'UI_CONFIRM'), 'Continuar', 3));
    root.appendChild(act);
  });
}

function showVeil(textLines: string[], ms: number, then: () => void) {
  // Texto en letra pixelada, una línea por elemento.
  const v = el('div', 'transition-veil', undefined, { role: 'status', 'aria-label': textLines.join(' ') });
  const lines = el('div', 'pix-lines veil-lines', undefined, { 'aria-hidden': 'true' });
  for (const line of textLines) {
    const c = pixelText(line, '#F1B54A', '#4A2A0E', true);
    c.classList.add('pix');
    c.style.width = `${c.width * 4}px`;
    c.style.height = `${c.height * 4}px`;
    lines.appendChild(c);
  }
  v.appendChild(lines);
  stage.appendChild(v);
  const tok = session?.token;
  window.setTimeout(() => { v.remove(); if (session?.token === tok) then(); }, settings.reducedMotion ? Math.min(ms, 400) : ms);
}

// ───────────────────────────── S02 · Prólogo ─────────────────────────────
function showS02() {
  let step = 0;
  mount('S02', (root) => {
    header(root);
    belt(root, 'Valcreo', null, 'Prólogo');
    const sceneZone = el('div', 'zone z-scene');
    const view = new SceneView('academy', {});
    sceneZone.appendChild(view.canvas);
    root.appendChild(sceneZone);
    root.appendChild(el('div', 'scene-frame', undefined, { 'aria-hidden': 'true' }));
    const inter = el('div', 'zone z-inter stack');
    const dots = el('div', 'dots', undefined, { 'aria-hidden': 'true' });
    for (let i = 0; i < 3; i++) dots.appendChild(el('i'));
    root.appendChild(inter);
    const act = el('div', 'zone z-actions');
    act.appendChild(button('Saltar', 'btn left', () => startEncounter(0), 'UI_PRESS'));
    act.appendChild(button('Continuar', 'btn primary', () => { if (step < 2) { step++; render(); } else startEncounter(0); }, 'UI_CONFIRM'));
    root.appendChild(act);
    const render = () => {
      if (step === 0) { view.key = 'academy'; view.mist = 0; view.overlay = (ctx, t) => { rect(ctx, 0, 0, SCENE_W, SCENE_H, 'rgba(0,0,0,0)'); drawPrism(ctx, 123, 16, 9, 'shining', t); }; view.set({}); }
      if (step === 1) {
        // El Prisma roto en su pedestal y sus 5 gemas saliendo despedidas fuera del cuadro (en bucle).
        view.key = 'summit'; view.mist = 0.25;
        const t0 = view.t;
        const from: [number, number] = [123, 88];
        const to: [number, number][] = [[-24, 40], [40, -24], [123, -30], [206, -24], [272, 40]];
        view.overlay = (ctx, t) => {
          const p = settings.reducedMotion ? 0.55 : Math.min(1, ((t - t0) % 3) / 1.6);
          const e = 1 - (1 - p) * (1 - p);
          GEM_ORDER.forEach((g, i) => {
            const [tx, ty] = to[i];
            const x = from[0] + (tx - from[0]) * e;
            const y = from[1] + (ty - from[1]) * e - Math.sin(e * Math.PI) * 18;
            if (p < 1) {
              for (let k = 1; k <= 3; k++) {
                const ek = Math.max(0, e - k * 0.06);
                rect(ctx, Math.round(from[0] + (tx - from[0]) * ek), Math.round(from[1] + (ty - from[1]) * ek - Math.sin(ek * Math.PI) * 18), 2, 2, '#FFF3C4');
              }
              drawGem(ctx, g, Math.round(x), Math.round(y), 6);
            }
          });
        };
        view.set({});
      }
      if (step === 2) { view.key = 'hall'; view.mist = 0; view.overlay = (ctx, t) => { heroShadow(ctx, 96, 108); drawHeroHD(ctx, session!.hero, 96, 108, 1, 'idle'); drawLumi(ctx, 150, 104, settings.reducedMotion ? 0 : t, 'alegre', 2); }; view.set({}); }
      inter.innerHTML = '';
      const line = PROLOGUE[step].replace('{nombre}', session!.hero.alias);
      inter.appendChild(lumiBubble(line, 'lumi prologue', step < 2 ? 'Narrador' : 'Lumi'));
      dots.querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i === step));
      inter.appendChild(dots);
      sfxPlay('LUMI_SPEAK');
    };
    render();
  });
}

// ───────────────────────────── S03/S04 · Encuentros ─────────────────────────────
const ENC_SLOTS: [number, number][] = [[0, 0], [126, 0], [252, 0], [378, 0]];
const FINAL_SLOTS: [number, number][] = [[20, 0], [190, 0], [360, 0]];

function encounterObjects(index: number): SceneObject[] {
  const s = session!;
  if (index === 5) return s.finalClasses.map((c) => finalObjectFor(c));
  const enc = ENCOUNTERS[index];
  return rotated(enc.objectIds, (s.seed >>> (index * 2)) % enc.objectIds.length).map((id) => getObject(id));
}

function startEncounter(index: number) {
  const s = session!;
  s.encIndex = index;
  if (index === 5 && !s.finalClasses.length) {
    const offer = buildFinalOffer(s.resolutions, s.triedClasses, s.seed);
    s.finalClasses = offer.classes;
    s.noneSolved = offer.noneSolved;
  }
  renderEncounter();
}

function makeEnv(obj: SceneObject, hint: (t: string | null) => void, onSfx?: (id: SfxId) => void): GameEnv {
  const s = session!;
  return {
    skin: obj.skin, encounterId: obj.encounterId, classId: obj.classId, hero: s.hero,
    reducedMotion: settings.reducedMotion, assistedStroke: settings.assistedStroke, visualHelp: settings.visualHelp,
    sfx: (id) => { if (session === s) { onSfx?.(id); sfxPlay(id); } },
    activity: () => { if (session === s) activity(); },
    hint,
  };
}

function renderEncounter() {
  const s = session!;
  const index = s.encIndex;
  const isFinal = index === 5;
  const enc = getEncounter(isFinal ? 'R6' : ENCOUNTERS[index].id);
  const objects = encounterObjects(index);

  mount(isFinal ? 'S04' : 'S03', (root) => {
    // ── Mundo a pantalla completa con desplazamiento lateral ──
    const worldZone = el('div', 'world-zone', undefined, { 'data-activity': '' });
    const canvas = pixCanvas(VIEW_W, VIEW_H, 540, 960);
    canvas.classList.add('world-canvas');
    canvas.setAttribute('aria-hidden', 'true');
    worldZone.appendChild(canvas);
    const objLayer = el('div', 'obj-layer world-objs');
    worldZone.appendChild(objLayer);
    const tools = el('div', 'strip-tools');
    worldZone.appendChild(tools);
    root.appendChild(worldZone);
    header(root);
    const beltEl = belt(root, enc.place, isFinal ? 5 : index, `${isFinal ? 6 : index + 1} / 6`);

    const stop = stopX(index);
    const ws: WorldState = {
      heroX: s.demo ? stop : Math.min(s.worldX ?? startX(index), stop),
      hero: s.hero, pose: 'idle',
      restored: Array.from({ length: 6 }, (_, i) => i < index),
      mist: Array.from({ length: 6 }, (_, i) => (i < index ? 0 : i === 5 ? 0.5 : 1)),
      gems: Array.from({ length: 6 }, (_, i) => (i < index || i > 4 ? null : GEM_ORDER[i])),
      prism: 'broken', t: 0, reducedMotion: settings.reducedMotion, showLumi: true,
    };

    const inter = el('div', 'zone z-inter world-inter stack');
    root.appendChild(inter);
    const panel = el('div', 'inter-panel');
    panel.style.display = 'none';
    const instr = el('div', 'instr');
    const gameHost = el('div', 'game-host');
    panel.append(instr, gameHost);
    root.appendChild(panel);
    const act = el('div', 'zone z-actions actions-play');
    root.appendChild(act);

    let hintEl: HTMLElement | null = null;
    let hintTimer: number | undefined;
    const showHint = (text: string | null) => {
      if (hintEl) { hintEl.remove(); hintEl = null; }
      window.clearTimeout(hintTimer);
      if (!text || session !== s) return;
      hintEl = el('div', 'lumi-hint');
      hintEl.appendChild(lumiBubble(text, 'lumi small'));
      root.appendChild(hintEl);
      hintTimer = window.setTimeout(() => showHint(null), 6000);
    };
    disposers.push(() => window.clearTimeout(hintTimer));

    let phase: 'walk' | 'setup' | 'play' | 'resolving' | 'resolved' = 'walk';
    let current: SceneObject | null = null;
    const signal = { skipped: false };

    // ── Bucle del mundo: caminar mientras se mantiene pulsado ──
    let holding = false;
    let walkClock = 0, sinceActivity = 0;
    let last = performance.now();
    let raf = 0;
    const SPEED = 72; // px de arte por segundo
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ws.t += dt;
      if (phase === 'walk') {
        if (holding && ws.heroX < stop) {
          ws.heroX = Math.min(stop, ws.heroX + SPEED * dt);
          s.worldX = ws.heroX;
          walkClock += dt;
          ws.pose = walkClock % 0.32 < 0.16 ? 'walkA' : 'walkB';
          sinceActivity += dt;
          if (sinceActivity > 1) { sinceActivity = 0; activity(); }
          if (ws.heroX >= stop) { holding = false; arrive(); }
        } else ws.pose = 'idle';
      }
      renderWorld(canvas, ws);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    disposers.push(() => cancelAnimationFrame(raf));

    const startHold = () => { if (phase === 'walk') { holding = true; activity(); } };
    const endHold = () => { holding = false; };
    worldZone.addEventListener('pointerdown', (e) => { if (phase === 'walk' && !(e.target as Element).closest('button')) startHold(); });
    const onUp = () => endHold();
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'walk' || e.key !== 'ArrowRight') return;
      e.preventDefault();
      if (e.type === 'keydown') startHold(); else endHold();
    };
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('blur', onUp);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    disposers.push(() => {
      window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('blur', onUp); window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey);
    });

    const enterWalk = () => {
      phase = 'walk';
      objLayer.style.display = 'none';
      inter.innerHTML = '';
      inter.appendChild(lumiBubble(`Sigamos el camino hacia ${isFinal ? 'la cima de la torre' : enc.place}.`, 'lumi small'));
      act.innerHTML = '';
      act.classList.add('center');
      const walkBtn = pixelLabel(el('button', 'btn primary cta walk-btn', 'Caminar', { type: 'button' }), 'Caminar >', 4);
      walkBtn.setAttribute('aria-label', 'Caminar: mantén pulsado para avanzar');
      walkBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); startHold(); });
      walkBtn.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); startHold(); } });
      walkBtn.addEventListener('keyup', (e) => { if (e.key === 'Enter' || e.key === ' ') endHold(); });
      walkBtn.addEventListener('contextmenu', (e) => e.preventDefault());
      act.appendChild(walkBtn);
      walkBtn.focus({ focusVisible: false } as FocusOptions);
    };

    const arrive = () => {
      act.classList.remove('center');
      ws.pose = 'idle';
      sfxPlay('UI_TRANSITION');
      enterSetup(true);
    };

    // ── Planteamiento ──
    const problemText = () => {
      let p = enc.problem;
      if (isFinal && s.noneSolved) p = 'Probemos algo distinto. ' + p;
      if (!/muchas formas/i.test(p)) p += ' Hay muchas formas de lograrlo. Usa lo que quieras.';
      return p;
    };

    const objButtons = new Map<string, HTMLButtonElement>();
    const slots = isFinal ? FINAL_SLOTS : ENC_SLOTS;
    objects.forEach((obj, i) => {
      const cls = CLASSES[obj.classId];
      const b = el('button', 'obj', undefined, { type: 'button', 'aria-label': `${obj.name} · ${cls.name}` });
      b.style.left = `${slots[i][0]}px`;
      b.style.top = `${slots[i][1]}px`;
      const frameEl = el('span', 'frame');
      const icon = pixCanvas(32, 32, 64, 64);
      frameEl.appendChild(icon);
      const tag = el('span', 'tag');
      const em = pixCanvas(16, 16, 16, 16);
      drawEmblem(em.getContext('2d')!, obj.classId, 0, 0, 1, PAL.violet);
      const txt = el('span');
      txt.append(el('span', 'cls', cls.name), el('br'), document.createTextNode(obj.name));
      tag.append(em, txt);
      b.append(frameEl, tag);
      const paintIcon = () => {
        const ctx = icon.getContext('2d')!;
        ctx.clearRect(0, 0, 32, 32);
        drawObjectIcon(ctx, obj.id, 0, 0, 1, s.tried.has(obj.id));
        b.classList.toggle('tried', s.tried.has(obj.id));
        if (s.tried.has(obj.id)) b.setAttribute('aria-label', `${obj.name} · ${cls.name} · probado`);
      };
      paintIcon();
      b.addEventListener('click', () => { if (phase === 'setup') { paintIcon(); openGame(obj); paintIcon(); } });
      objButtons.set(obj.id, b);
      objLayer.appendChild(b);
    });

    const enterSetup = (first: boolean) => {
      phase = 'setup';
      worldZone.classList.remove('strip');
      objLayer.style.display = '';
      panel.style.display = 'none';
      inter.style.display = '';
      inter.innerHTML = '';
      inter.appendChild(lumiBubble(problemText()));
      inter.appendChild(el('div', 'setup-note', isFinal
        ? 'Toca uno de los objetos que rodean el pedestal.'
        : 'Toca un objeto para probarlo. Lo que hagas en cada uno se guarda.'));
      act.innerHTML = '';
      tools.innerHTML = '';
      if (first) sfxPlay('LUMI_SPEAK');
      audio.setDuck('minigame', false);
    };

    // ── Juego ──
    const pauseClock = (sl: GameSlot) => { if (sl.shownAt !== null) { sl.activeMs += performance.now() - sl.shownAt; sl.shownAt = null; } };
    const openGame = (obj: SceneObject) => {
      current = obj;
      phase = 'play';
      sfxPlay('SKILL_PICK');
      if (!s.tried.has(obj.id)) { s.tried.add(obj.id); count(counters.tried, obj.id); }
      if (!s.triedClasses.includes(obj.classId)) s.triedClasses.push(obj.classId);
      let slot = s.games.get(obj.id);
      if (!slot) {
        const ns: GameSlot = { game: null, assisted: false, failed: false, activeMs: 0, shownAt: null, previews: 0, resets: 0 };
        slot = ns;
        try { slot.game = REGISTRY[obj.classId](makeEnv(obj, showHint, (id) => { if (id === 'PREVIEW_START') ns.previews++; })); }
        catch (err) { slot.failed = true; incident(`Minirreto ${obj.classId}/${obj.skin} no se pudo abrir: ${String(err)}`); }
        s.games.set(obj.id, slot);
      }
      worldZone.classList.add('strip');
      inter.style.display = 'none';
      panel.style.display = '';
      instr.innerHTML = '';
      instr.append(el('span', 'tag', CLASSES[obj.classId].name), document.createTextNode(obj.instruction));
      gameHost.innerHTML = '';
      slot.shownAt = performance.now();
      if (slot.game) { gameHost.appendChild(slot.game.el); slot.game.onShow?.(); }
      else gameHost.appendChild(el('div', 'e00', 'Este objeto descansa ahora mismo. Prueba otra forma o pide ayuda a Lumi.'));
      audio.setDuck('minigame', true);
      tools.innerHTML = '';
      if (slot.game) {
        tools.append(
          button('↺ Reiniciar pieza', 'mg-btn', () => { slot!.resets++; slot!.game!.resetPiece(); }, 'RESET_SOFT'),
        );
      }
      act.innerHTML = '';
      act.append(
        button('Otra forma', 'btn left', () => {
          pauseClock(slot!);
          showHint(null);
          slot!.game?.onHide?.();
          gameHost.innerHTML = '';
          current = null;
          enterSetup(false);
        }, 'UI_BACK'),
        button('✦ Ayúdame, Lumi', 'btn help', () => resolve(obj, true), 'UI_TRANSITION'),
        button('Listo', 'btn primary', () => resolve(obj, false), 'UI_CONFIRM'),
      );
    };

    // ── Resolución ──
    const resolve = (obj: SceneObject, byLumi: boolean) => {
      if (phase !== 'play') return;
      phase = 'resolving';
      showHint(null);
      const slot = s.games.get(obj.id)!;
      pauseClock(slot);
      const game = slot.game;
      let quality = 0, complete = false;
      if (!byLumi && game) {
        try { quality = Math.max(0, Math.min(100, Number(game.quality()) || 0)); complete = game.isComplete() && !slot.assisted; }
        catch (err) { incident(`Calidad no disponible en ${obj.classId}: ${String(err)}`); }
      }
      const by: ClassId | 'lumi' = byLumi || !game ? 'lumi' : obj.classId;
      if (!s.demo) {
        const seconds = Math.round(slot.activeMs / 1000);
        const tries = Math.max(0, slot.previews - 1) + slot.resets;
        s.resolutions.push({ encounterId: enc.id, order: index, by, objectId: obj.id, quality, assisted: slot.assisted, complete, seconds, tries });
        if (by === 'lumi') count(counters.help, enc.id); else count(counters.resolvedBy, obj.id);
      }
      act.innerHTML = '';
      tools.innerHTML = '';
      const advance = button(isFinal ? 'Descubrir mi camino' : 'Continuar', 'btn primary', () => {
        if (phase === 'resolving') { signal.skipped = true; return; } // salta la animación
        finishEncounter();
      }, 'UI_CONFIRM');
      act.appendChild(advance);
      advance.focus();
      void playResolution(obj, by, complete, game);
    };

    const playResolution = async (obj: SceneObject, by: ClassId | 'lumi', complete: boolean, game: MiniGame | null) => {
      const tok = s.token;
      const alive = () => session === s && s.token === tok;
      if (by !== 'lumi' && game?.celebrate && !settings.reducedMotion) {
        try { await Promise.race([game.celebrate(signal), new Promise<void>((r) => setTimeout(r, 4500))]); }
        catch (err) { incident(`Celebración ${obj.classId}: ${String(err)}`); }
      }
      if (!alive()) return;
      game?.onHide?.();
      audio.setDuck('minigame', false);
      panel.style.display = 'none';
      worldZone.classList.remove('strip');
      objLayer.style.display = 'none';
      inter.style.display = '';
      inter.innerHTML = '';
      // El héroe usa el objeto (o Lumi canaliza la luz)
      ws.pose = 'use';
      if (by === 'lumi') sfxPlay('UI_TRANSITION');
      else if (session?.sound) { audio.setDuck('skill', true); audio.playClass(by); }
      await wait(500, signal);
      if (!alive()) return;
      // La Bruma se retira y el obstáculo cambia
      ws.restored[index] = true;
      if (isFinal) ws.prism = 'shining';
      sfxPlay('MIST_CLEAR');
      const m0 = ws.mist[index];
      const steps = signal.skipped || settings.reducedMotion ? 1 : 9;
      for (let i = 1; i <= steps; i++) { ws.mist[index] = m0 * (1 - i / steps); await wait(90, signal); if (!alive()) return; }
      ws.mist[index] = 0;
      audio.setDuck('skill', false);
      // La gema vuela al cinturón
      if (!isFinal && enc.gem) {
        const gi = GEM_ORDER.indexOf(enc.gem);
        const from = gemOnScreen(index, ws.heroX);
        ws.gems[index] = null;
        const target = beltEl.querySelectorAll('canvas[data-gem]')[gi];
        if (!signal.skipped && !settings.reducedMotion && target && from) {
          const fly = pixCanvas(16, 16, 32, 32);
          fly.classList.add('gem-fly');
          drawGem(fly.getContext('2d')!, enc.gem, 8, 8, 6);
          const to = stagePos(target);
          fly.style.left = `${from[0] * 2 - 16}px`; fly.style.top = `${from[1] * 2 - 16}px`;
          fly.style.transform = 'scale(2)';
          stage.appendChild(fly);
          requestAnimationFrame(() => requestAnimationFrame(() => { fly.style.left = `${to.x}px`; fly.style.top = `${to.y}px`; fly.style.transform = 'scale(1)'; }));
          await wait(720, signal);
          fly.remove();
        }
        if (!alive()) return;
        refreshBelt(beltEl);
        sfxPlay('GEM_GET', { gemIndex: gi });
      } else if (isFinal) {
        sfxPlay('PORTAL_OPEN');
      }
      // Sello y frase de Lumi
      ws.pose = 'cheer';
      if (by !== 'lumi') {
        const seal = el('div', 'seal', complete ? 'Idea creada' : 'Idea explorada', { role: 'status' });
        worldZone.appendChild(seal);
        if (complete) sfxPlay('PUZZLE_COMPLETE');
      }
      const line = by === 'lumi'
        ? (isFinal ? 'Lumi canaliza las cinco gemas y el Prisma vuelve a brillar.' : 'Lumi abre el camino con su luz. La gema vuelve igual.')
        : obj.closing;
      inter.appendChild(lumiBubble(line));
      if (isFinal) inter.appendChild(lumiBubble('¡El Prisma brilla otra vez y Grisvald recuerda lo que le gustaba crear!', 'lumi small'));
      sfxPlay('LUMI_SPEAK');
      phase = 'resolved';
      if (session?.sound) audio.enterScreen(musicFor(screen), gemsCollected());
    };

    const finishEncounter = () => {
      if (phase !== 'resolved') return;
      for (const [, slot] of s.games) { try { slot.game?.destroy(); } catch { /* ya destruido */ } }
      s.games.clear();
      s.worldX = ws.heroX;
      if (s.demo) { const back = s.demoReturn; cleanupSilently(); back?.(); return; }
      if (isFinal) showS05();
      else startEncounter(index + 1);
    };

    disposers.push(() => { for (const [, slot] of s.games) slot.game?.onHide?.(); });
    if (ws.heroX >= stop) { enterSetup(true); objLayer.style.display = ''; } else enterWalk();
  });
}

// ───────────────────────────── S05 · Revelación ─────────────────────────────
function computeResult(): ResultData {
  const s = session!;
  let aff: AffinityResult;
  try { aff = evaluate(s.resolutions); }
  catch (err) {
    incident(`Fallo al calcular el perfil: ${String(err)}`);
    const zero = Object.fromEntries(CLASS_IDS.map((c) => [c, 0])) as Record<ClassId, number>;
    aff = { scores: zero, solvedCount: { ...zero }, lastUsed: { ...zero }, outcome: { kind: 'explorer' } };
  }
  const o = aff.outcome;
  if (o.kind === 'class') {
    return { aff, mainClasses: [o.main], rec: candidateFor(o.main, aff.scores, o.secondary) };
  }
  if (o.kind === 'tie') {
    const [a, b] = o.classes;
    const ra = candidateFor(a, aff.scores, o.secondary), rb = candidateFor(b, aff.scores, o.secondary);
    const sum = (r: Recommendation | null) => (r ? affinityOf(r.course, aff.scores) : -1);
    const first = sum(ra) >= sum(rb) ? ra : rb;
    const other = first === ra ? rb : ra;
    return { aff, mainClasses: [a, b], rec: first, otherId: other && other.course.id !== first?.course.id ? other.course.id : undefined };
  }
  return { aff, mainClasses: [], rec: null };
}

function showS05() {
  const s = session!;
  s.result = computeResult();
  s.reachedResult = true;
  count('reachedResult');
  const r = s.result;
  const o = r.aff.outcome;
  if (o.kind === 'class') count(counters.classShown, o.main);
  else if (o.kind === 'tie') count(counters.classShown, `${o.classes[0]}+${o.classes[1]}`);
  else count(counters.classShown, 'Explorador');
  s.selectedCourseId = r.rec?.course.id ?? null;
  if (r.rec) count(counters.courseSelected, r.rec.course.id);

  mount('S05', (root) => {
    header(root);
    belt(root, 'Revelación', null, '6 / 6');
    audio.enterScreen(null);
    sfxPlay('REVEAL_SHORT');
    const wrap = el('div', 'result-scroll');
    wrap.style.bottom = '104px';
    const art = pixCanvas(SCENE_W, SCENE_H, 492, 360);
    art.classList.add('reveal-art');
    const cls: ClassId | null = o.kind === 'class' ? o.main : o.kind === 'tie' ? o.classes[0] : null;
    let p = settings.reducedMotion ? 1 : 0;
    let t = 0;
    const draw = () => {
      renderScene(art, 'summit', 0, { restored: p > 0.45, grisvaldRestored: p > 0.6, hero: s.hero, heroPose: p > 0.7 ? 'cheer' : 'idle', showLumi: true, t, reducedMotion: settings.reducedMotion });
      const ctx = art.getContext('2d')!;
      if (p < 0.45) GEM_ORDER.forEach((g, i) => {
        const k = Math.min(1, p / 0.45);
        const sx = 76 + i * 4, sy = 126;
        drawGem(ctx, g, sx + (123 - sx) * k + Math.cos(i * 1.3) * 20 * (1 - k), sy + (88 - sy) * k, 4);
      });
      if (p > 0.5) { ctx.globalAlpha = 0.22; poly(ctx, [[118, 96], [128, 96], [86, 150], [56, 150]], PAL.gold); ctx.globalAlpha = 1; }
      if (cls && p > 0.7) drawClassAccessory(ctx, cls, 76, 128);
    };
    draw();
    if (!settings.reducedMotion) {
      const id = window.setInterval(() => { t += 0.1; p = Math.min(1, p + 0.1 / 6); draw(); }, 100);
      disposers.push(() => window.clearInterval(id));
    }
    wrap.appendChild(art);
    const text = el('div', 'panel stack');
    if (o.kind === 'class') {
      const c = CLASSES[o.main];
      text.appendChild(el('div', 'cls-name', `${c.name} · ${c.discipline}`));
      text.appendChild(el('div', 'reveal-text', `Has elegido ${c.chose} y te ha salido con naturalidad. Puedes explorar el camino del ${c.name} · ${c.discipline}.`));
      const reasons = buildReasons(o.main, s.resolutions, (id) => getObject(id).did);
      if (reasons) text.appendChild(el('div', 'reveal-reasons', `${reasons.replace(/\.$/, '')}: ${lowerFirst(c.revelation)}`));
      else text.appendChild(el('div', 'reveal-reasons', c.revelation));
    } else if (o.kind === 'tie') {
      text.appendChild(el('div', 'cls-name', 'Dos afinidades para explorar'));
      text.appendChild(el('div', 'reveal-text', 'Dos caminos te han llamado la atención.'));
      for (const id of o.classes) {
        const c = CLASSES[id];
        text.appendChild(el('div', 'reveal-reasons', `${c.name} · ${c.discipline}. ${c.revelation}`));
      }
    } else {
      text.appendChild(el('div', 'cls-name', 'Explorador'));
      text.appendChild(el('div', 'reveal-text', 'Tu aventura acaba de empezar. Puedes explorar varias formas de crear.'));
    }
    wrap.appendChild(text);
    root.appendChild(wrap);
    const act = el('div', 'zone z-actions');
    const go = button('Ver mi curso', 'btn primary', () => showS06(o.kind === 'explorer' ? 'list' : 'card'), 'UI_CONFIRM');
    act.appendChild(go);
    root.appendChild(act);
    go.focus();
  });
}

function lowerFirst(t: string) { return t.charAt(0).toLowerCase() + t.slice(1); }

// ───────────────────────────── S06 · Tu próximo camino ─────────────────────────────
function activeCourse(): CourseDefinition | null {
  const id = session?.selectedCourseId;
  return id ? CATALOG.find((c) => c.id === id) ?? null : null;
}

function showS06(view: 'card' | 'list' = 'card', filter: ListFilter = 'all') {
  const s = session!;
  const r = s.result!;
  mount('S06', (root) => {
    header(root, false);
    belt(root, 'Tu camino', null, '6 / 6');
    if (view === 'list') renderList(root, filter);
    else renderCard(root);
    const act = el('div', 'zone z-actions');
    if (view === 'list' && (r.rec || s.selectedCourseId)) {
      act.appendChild(button(r.rec ? 'Volver a mi recomendación' : 'Volver a la ficha', 'btn left', () => {
        if (r.rec && s.selectedCourseId !== r.rec.course.id && !activeCourse()) s.selectedCourseId = r.rec.course.id;
        if (r.rec) s.selectedCourseId = r.rec.course.id;
        showS06('card');
      }, 'UI_BACK'));
    }
    if (view === 'card') act.appendChild(button('Ver todos los cursos', 'btn left', () => showS06('list'), 'UI_OPEN'));
    act.appendChild(button('Finalizar', 'btn primary', () => {
      showVeil(['Gracias por salvar', 'Valcreo'], 1200, () => cleanup('finalizar'));
    }, 'UI_CONFIRM'));
    root.appendChild(act);
  });
}

function identityBlock(): HTMLElement {
  const s = session!;
  const o = s.result!.aff.outcome;
  const box = el('div', 'result-class');
  const c = pixCanvas(40, 46, 120, 138);
  const ctx = c.getContext('2d')!;
  ctx.globalAlpha = 0.25; drawPrism(ctx, 20, 18, 16, 'whole'); ctx.globalAlpha = 1;
  heroShadow(ctx, 6, 3);
  drawHeroHD(ctx, s.hero, 6, 3, 1, 'cheer');
  const main = o.kind === 'class' ? o.main : o.kind === 'tie' ? o.classes[0] : null;
  if (main) drawClassAccessory(ctx, main, 30, 26);
  box.appendChild(c);
  const txt = el('div', 'stack');
  txt.style.gap = '4px';
  if (o.kind === 'class') {
    txt.append(el('div', 'cls-name', CLASSES[o.main].name), el('div', 'cls-disc', CLASSES[o.main].discipline), el('div', 'mg-note', CLASSES[o.main].revelation));
  } else if (o.kind === 'tie') {
    txt.append(el('div', 'cls-name', 'Dos afinidades'), el('div', 'cls-disc', o.classes.map((k) => `${CLASSES[k].name} · ${CLASSES[k].discipline}`).join(' / ')));
  } else {
    txt.append(el('div', 'cls-name', 'Explorador'), el('div', 'cls-disc', 'Varias formas de crear'));
  }
  box.appendChild(txt);
  return box;
}

function renderCard(root: HTMLElement) {
  const s = session!;
  const r = s.result!;
  const wrap = el('div', 'result-scroll');
  wrap.appendChild(el('h1', 'title-banner small', 'Tu camino'));
  wrap.appendChild(identityBlock());
  if (r.rec && s.selectedCourseId !== r.rec.course.id) {
    wrap.appendChild(button('Volver a mi recomendación', 'btn link-btn', () => { s.selectedCourseId = r.rec!.course.id; sfxPlay('UI_SELECT'); showS06('card'); }, null));
  }
  const course = activeCourse();
  if (!course) {
    wrap.appendChild(el('div', 'course-card', 'Elige un curso de la lista para ver su código.'));
  } else {
    const card = el('div', 'course-card', undefined, { 'aria-live': 'polite' });
    card.appendChild(el('div', 'type', CATEGORY_LABEL[course.category]));
    card.appendChild(el('div', 'name', course.officialTitle));
    const isRec = r.rec?.course.id === course.id;
    const fitsMain = r.mainClasses.some((m) => (course.classRelations[m] ?? 0) >= 2);
    const why = isRec
      ? `Encaja con tu forma de crear: ${CLASSES[r.rec!.reasonClass].chose}. ${course.summary}`
      : fitsMain ? `Encaja contigo. ${course.summary}` : course.summary;
    card.appendChild(el('div', 'why', why));
    if (course.accessNote) card.appendChild(el('div', 'access', course.accessNote));
    wrap.appendChild(card);
    const qrZone = el('div', 'qr-zone');
    const url = resolveTarget(course.id);
    const svg = url ? renderQrSvg(url, 224) : null;
    const qr = el('button', 'qr-box', undefined, { type: 'button', 'aria-label': 'Ampliar código QR' });
    qr.style.border = 'none'; qr.style.padding = '0'; qr.style.cursor = 'pointer';
    if (svg) qr.innerHTML = svg; else { qr.classList.add('empty'); qr.textContent = 'Código no disponible: pide ayuda al personal de EVAD.'; }
    qr.addEventListener('click', () => { sfxPlay('UI_OPEN'); if (svg) openBigQr(course); });
    qrZone.appendChild(qr);
    const side = el('div', 'stack');
    side.appendChild(el('div', 'qr-caption', 'Escanea para ver este curso en la web de EVAD. El registro se hace desde tu móvil.'));
    side.appendChild(button('Ver detalles', 'btn', () => openDetails(course), 'UI_OPEN'));
    if (svg) side.appendChild(button('Ampliar QR', 'btn', () => openBigQr(course), 'UI_OPEN'));
    qrZone.appendChild(side);
    wrap.appendChild(qrZone);
  }
  root.appendChild(wrap);
}

const FILTERS: [ListFilter, string][] = [['all', 'Todos'], ['iniciacion', 'Iniciación'], ['bootcamp', 'Bootcamp'], ['experto', 'Experto'], ['master', 'Máster'], ['kids', 'EVAD Kids (7–16 años)']];

function renderList(root: HTMLElement, filter: ListFilter) {
  const s = session!;
  const r = s.result!;
  const explorer = r.aff.outcome.kind === 'explorer';
  const wrap = el('div', 'list-wrap');
  if (explorer) wrap.appendChild(el('div', 'subtitle', 'Tu aventura acaba de empezar. Aquí tienes ideas para empezar.'));
  wrap.appendChild(el('h2', 'title-banner small', 'Todos los cursos'));
  const chips = el('div', 'chips', undefined, { role: 'group', 'aria-label': 'Filtros' });
  for (const [f, label] of FILTERS) {
    const c = button(label, 'chip', () => showS06('list', f), 'UI_SELECT_SOFT');
    c.setAttribute('aria-pressed', String(f === filter));
    chips.appendChild(c);
  }
  wrap.appendChild(chips);
  const list = el('div', 'course-list', undefined, { role: 'list' });
  const items = listAll(r.aff.scores, r.mainClasses, filter, { explorer, highlightId: r.otherId });
  for (const it of items) {
    const b = el('button', 'course-item', undefined, { type: 'button', role: 'listitem' });
    if (it.course.id === s.selectedCourseId) b.classList.add('active');
    b.appendChild(el('div', '', it.course.officialTitle));
    const meta = el('div', 'meta');
    meta.appendChild(el('span', '', CATEGORY_LABEL[it.course.category]));
    if (it.idea) meta.appendChild(el('span', 'badge idea', 'Ideas para empezar'));
    if (it.fits) meta.appendChild(el('span', 'badge', 'Encaja contigo'));
    if (it.highlighted) meta.appendChild(el('span', 'badge hl', 'Tu otra afinidad'));
    if (it.course.category === 'kids') meta.appendChild(el('span', '', 'Puedes revisarlo con tu familia'));
    b.appendChild(meta);
    b.addEventListener('click', () => {
      s.selectedCourseId = it.course.id; // título, motivo y QR cambian en la misma transacción
      count(counters.courseSelected, it.course.id);
      if (it.course.category === 'kids') count('kids');
      sfxPlay('UI_SELECT');
      showS06('card');
    });
    list.appendChild(b);
  }
  if (!items.length) list.appendChild(el('div', 'mg-note', 'No hay cursos en este filtro.'));
  wrap.appendChild(list);
  root.appendChild(wrap);
}

function openDetails(course: CourseDefinition) {
  const ov = el('div', 'overlay');
  const d = el('div', 'dialog', undefined, { role: 'dialog', 'aria-modal': 'true', 'aria-label': course.officialTitle });
  d.style.textAlign = 'left';
  d.append(el('div', 'mg-note', CATEGORY_LABEL[course.category]), el('h2', '', course.officialTitle), el('div', 'body', course.summary));
  if (course.accessNote) d.appendChild(el('div', 'body', course.accessNote));
  d.appendChild(el('div', 'mg-note', 'Encontrarás toda la información en la ficha del curso; escanea el código desde tu móvil.'));
  const back = button('Volver', 'btn primary', () => ov.remove(), 'UI_BACK');
  d.appendChild(back);
  ov.appendChild(d);
  stage.appendChild(ov);
  back.focus();
}

function openBigQr(course: CourseDefinition) {
  const url = resolveTarget(course.id);
  const svg = url ? renderQrSvg(url, 420) : null;
  if (!svg) return;
  const ov = el('div', 'qr-big', undefined, { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Código QR ampliado' });
  const box = el('div');
  box.innerHTML = svg;
  const back = button('Volver', 'btn primary', () => ov.remove(), 'UI_BACK');
  ov.append(el('div', 'cls-name', course.officialTitle), box, el('div', 'body', 'Escanéalo con tu móvil para ver el curso en la web de EVAD.'), back);
  (ov.firstChild as HTMLElement).style.color = 'var(--text-ink)';
  stage.appendChild(ov);
  back.focus();
}

// ───────────────────────────── R00 · Limpieza de sesión ─────────────────────────────
function teardownSession(reason: string) {
  const s = session;
  if (s) {
    if (!s.demo && !s.reachedResult && reason !== 'operador-demo') {
      const where = screen === 'S03' || screen === 'S04' ? ENCOUNTERS[s.encIndex]?.id ?? 'R6' : screen;
      count(counters.abandon, where);
    }
    s.token = -1; // invalida el token antes de cancelar tareas
    for (const [, slot] of s.games) { try { slot.game?.destroy(); } catch { /* ya destruido */ } }
    s.games.clear();
  }
  session = null;
  tokenSeq++;
  idle.disarm();
  for (const d of disposers) { try { d(); } catch { /* ya liberado */ } }
  disposers = [];
  hideIdleWarning();
  audio.reset();
  prefSound = false;
  stage.innerHTML = '';
  applySettings(); // restaura las preferencias de instalación
}

function cleanup(reason: string) {
  teardownSession(reason);
  if (maintenance) { renderOperator(); return; }
  showS00();
}

function cleanupSilently() { teardownSession('operador-demo'); }

// ───────────────────────────── M00 · Modo operador ─────────────────────────────
function openOperator() {
  if (session) teardownSession('mantenimiento');
  maintenance = true;
  renderOperator();
}

async function saveSettings() {
  try {
    if (host) await host.saveSettings(settings);
    else localStorage.setItem('evad.settings.v1', JSON.stringify(settings));
  } catch (err) { incident(`No se pudieron guardar los ajustes: ${String(err)}`); }
  applySettings();
}

function renderOperator() {
  for (const d of disposers) { try { d(); } catch { /* ya liberado */ } }
  disposers = [];
  idle.disarm();
  stage.innerHTML = '';
  screen = 'M00';
  const op = el('div', 'op', undefined, { role: 'region', 'aria-label': 'Modo operador' });
  op.appendChild(el('h2', '', 'M00 · Mantenimiento'));
  op.appendChild(el('div', 'mg-note', 'El público ve «Volvemos enseguida». Ningún dato aquí identifica a visitantes.'));
  const info = el('table');
  const rows: [string, string][] = [
    ['Aplicación', `${buildInfo.app} (${buildInfo.host ?? 'navegador'}${buildInfo.electron ? ' · Electron ' + buildInfo.electron : ''})`],
    ['Guion', 'Las cinco gemas del Prisma · v2.0'],
    ['Catálogo', `${CATALOG_META.catalogVersion} · ${CATALOG.length} fichas`],
    ['Resolución', `${window.innerWidth}×${window.innerHeight} @${window.devicePixelRatio}x`],
    ['Audio', audio.available ? 'disponible' : 'no disponible'],
    ['Validación', (() => { const e = bootValidate(); return e.length ? `${e.length} errores` : 'correcta'; })()],
  ];
  for (const [k, v] of rows) { const tr = el('tr'); tr.append(el('td', '', k), el('td', '', v)); info.appendChild(tr); }
  op.appendChild(info);

  op.appendChild(el('h2', '', 'Ajustes de instalación'));
  const check = (key: 'largeText' | 'reducedMotion' | 'visualHelp' | 'assistedStroke', label: string) => {
    const l = el('label');
    const i = el('input', '', undefined, { type: 'checkbox' });
    i.checked = settings[key];
    i.addEventListener('change', () => { settings[key] = i.checked; void saveSettings(); });
    l.append(i, label);
    op.appendChild(l);
  };
  check('largeText', 'Texto grande');
  check('reducedMotion', 'Movimiento reducido');
  check('visualHelp', 'Ayuda visual (pictogramas y ranuras numeradas)');
  check('assistedStroke', 'Trazo asistido (MG05, MG06 y MG07)');
  const lim = el('label');
  const sel = el('select');
  for (const m of [0, 5, 8, 10, 15]) { const o = el('option', '', m ? `${m} minutos` : 'Desactivado', { value: String(m) }); if (settings.safetyMinutes === m) o.selected = true; sel.appendChild(o); }
  sel.addEventListener('change', () => { settings.safetyMinutes = Number(sel.value); void saveSettings(); });
  lim.append('Límite de seguridad de sesión: ', sel);
  op.appendChild(lim);
  const vol = el('label');
  const range = el('input', '', undefined, { type: 'range', min: '0', max: '1', step: '0.05' });
  range.value = String(settings.volume);
  range.addEventListener('change', () => { settings.volume = Number(range.value); void saveSettings(); });
  vol.append('Volumen máximo de instalación: ', range);
  op.appendChild(vol);

  op.appendChild(el('h2', '', 'Acciones'));
  const row = el('div', 'row');
  const opBtn = (label: string, fn: () => void) => { const b = el('button', 'ctl', label, { type: 'button' }); b.addEventListener('click', fn); row.appendChild(b); return b; };
  opBtn('Probar sonido', () => { if (audio.unlockFromGesture()) { audio.setMuted(false); audio.play('TECH_NOTICE'); } });
  const qrSel = el('select');
  for (const c of CATALOG) qrSel.appendChild(el('option', '', `${c.id} · ${c.officialTitle}`, { value: c.id }));
  row.appendChild(qrSel);
  opBtn('Mostrar QR de prueba', () => { const c = CATALOG.find((x) => x.id === qrSel.value); if (c) openBigQr(c); });
  op.appendChild(row);
  const row2 = el('div', 'row');
  const encSel = el('select');
  for (const e of ENCOUNTERS) encSel.appendChild(el('option', '', `${e.id} · ${e.place}`, { value: e.id }));
  row2.appendChild(encSel);
  const b2 = el('button', 'ctl', 'Probar encuentro (demo)', { type: 'button' });
  b2.addEventListener('click', () => startDemo(encSel.value as EncounterId));
  row2.appendChild(b2);
  op.appendChild(row2);
  const row3 = el('div', 'row');
  const b3 = el('button', 'ctl', 'Exportar resumen local', { type: 'button' });
  b3.addEventListener('click', () => exportSummary());
  const b4 = el('button', 'ctl', 'Reiniciar contadores', { type: 'button' });
  b4.addEventListener('click', () => { if (confirm('¿Reiniciar los contadores agregados?')) { counters = emptyCounters(); saveCounters(); renderOperator(); } });
  const b5 = el('button', 'ctl', 'Reiniciar experiencia', { type: 'button' });
  b5.addEventListener('click', () => { maintenance = false; restartExperience(); });
  const b6 = el('button', 'ctl', 'Cerrar mantenimiento', { type: 'button' });
  b6.addEventListener('click', () => { maintenance = false; restartExperience(); });
  row3.append(b3, b4, b5, b6);
  op.appendChild(row3);

  op.appendChild(el('h2', '', 'Contadores agregados'));
  op.appendChild(el('pre', 'mg-note', summaryText()));
  op.appendChild(el('h2', '', 'Incidencias técnicas'));
  if (!incidents.length) op.appendChild(el('div', 'ok', 'Sin incidencias.'));
  for (const i of incidents) op.appendChild(el('div', 'err', i));
  stage.appendChild(op);
}

function restartExperience() {
  teardownSession('mantenimiento');
  const errors = bootValidate();
  if (errors.length) { errors.forEach((e) => incident(e)); showE00(); return; }
  showS00();
}

function summaryText(): string {
  const fmt = (m: Record<string, number>) => Object.entries(m).sort().map(([k, v]) => `  ${k}: ${v}`).join('\n') || '  —';
  return [
    `Sesiones iniciadas: ${counters.started}`,
    `Sesiones que llegan al resultado: ${counters.reachedResult}`,
    `Uso del acceso Kids: ${counters.kids}`,
    `Incidencias de recursos: ${counters.incidents}`,
    'Abandono por pantalla o encuentro:', fmt(counters.abandon),
    '«Ayúdame, Lumi» por encuentro:', fmt(counters.help),
    '«Ver ejemplo» por encuentro:', fmt(counters.example),
    'Objeto usado para resolver:', fmt(counters.resolvedBy),
    'Objetos probados:', fmt(counters.tried),
    'Clase mostrada:', fmt(counters.classShown),
    'Curso seleccionado (QR mostrado, no escaneado):', fmt(counters.courseSelected),
  ].join('\n');
}

async function exportSummary() {
  const text = `EVAD · Las cinco gemas del Prisma · resumen local\n${new Date().toISOString()}\n\n${summaryText()}\n`;
  try {
    if (host) { await host.exportSummary(text); return; }
    const a = el('a', '', undefined, { download: 'evad-resumen.txt', href: URL.createObjectURL(new Blob([text], { type: 'text/plain' })) });
    a.click();
  } catch (err) { incident(`Exportación fallida: ${String(err)}`); }
}

/** OP04: encuentro en modo demo, sin contadores ni resultado. */
function startDemo(id: EncounterId) {
  teardownSession('operador-demo');
  startSession(true);
  const s = session!;
  s.hero = HEROES[s.seed % HEROES.length];
  s.demoReturn = () => { if (maintenance) renderOperator(); else showS00(); };
  const index = ENCOUNTERS.findIndex((e) => e.id === id);
  if (index === 5) {
    const offer = buildFinalOffer([], [], s.seed);
    s.finalClasses = offer.classes;
  }
  startEncounter(Math.max(0, index));
}

// Utilidades expuestas para pruebas manuales en el navegador (sin datos personales).
(window as unknown as Record<string, unknown>).__evad = { get screen() { return screen; }, openOperator };

void makeRng; // reservado para variaciones por semilla
void boot();
