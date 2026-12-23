// MG10 «El pregón» · Bardo (C10) · plantilla T01 «Decidir y ver consecuencias».
// Seis vecinos con una regla visible. El pregón tiene saludo, promesa, llamada y
// canal. Calidad = 16,7 por vecino que sale (máx. 100), sobre la selección actual.
import type { GameFactory, MiniGame } from './types';
import type { SkinId } from '../content/story';
import { h, board, sleep, demoHand, round1 } from './common';
import { PAL, rect, disc, poly } from '../art/pixel';
import { drawVillager } from '../art/sprites';

type Part = 'hook' | 'benefit' | 'call' | 'channel';
const PARTS: Part[] = ['hook', 'benefit', 'call', 'channel'];
const PART_LABEL: Record<Part, string> = { hook: 'Saludo', benefit: 'Promesa', call: 'Llamada', channel: 'Canal' };

interface Rule { part: Part; value: number; equal: boolean } // equal=false → «distinto de»
interface Person { kind: number; guard: boolean; child?: boolean; says: string; rule: Rule }
interface Level {
  title: string;
  options: Record<Part, [string, string, string]>;
  people: Person[];
  out: string;   // texto al salir
  stay: string;  // texto al quedarse
}

// En cada nivel, la opción 0 de saludo, promesa y llamada es la que convence;
// el canal se deduce de las reglas de canal.
const LEVELS: Record<SkinId, Level> = {
  a: {
    title: 'Pregón de la plaza',
    options: {
      hook: ['¡Buenas noticias, vecinos!', '¡Atención, atención!', '¡Escuchad al alcalde!'],
      benefit: ['La Bruma se ha ido: es seguro', 'Habrá pan para todos', 'El alcalde lo ordena'],
      call: ['Salid a la plaza ahora', 'Pensadlo con calma', 'Venid algún día'],
      channel: ['Campana', 'Cartel', 'Trovador'],
    },
    people: [
      { kind: 0, guard: false, says: 'Tengo miedo. ¿Es seguro salir?', rule: { part: 'benefit', value: 0, equal: true } },
      { kind: 1, guard: false, says: 'Los ruidos fuertes me asustan.', rule: { part: 'channel', value: 0, equal: false } },
      { kind: 2, guard: false, says: 'No sé qué tengo que hacer.', rule: { part: 'call', value: 0, equal: true } },
      { kind: 3, guard: false, says: '¿Qué hay de nuevo?', rule: { part: 'hook', value: 0, equal: true } },
      { kind: 0, guard: false, says: 'No leo carteles: cuéntamelo.', rule: { part: 'channel', value: 1, equal: false } },
      { kind: 1, guard: false, child: true, says: '¿Hay canciones para los niños?', rule: { part: 'channel', value: 2, equal: true } },
    ],
    out: '¡Salgo!',
    stay: 'Me quedo.',
  },
  b: {
    title: 'Llamada a la guardia',
    options: {
      hook: ['¡Valientes guardias de Valcreo!', '¡Eh, vosotros!', '¡Atención, atención!'],
      benefit: ['La luz ha vuelto al castillo', 'Habrá doble ración', 'Es orden del capitán'],
      call: ['Formad ante el trono', 'Venid si os apetece', 'Ya veréis qué hacer'],
      channel: ['Cuerno', 'Estandarte', 'Heraldo cantor'],
    },
    people: [
      { kind: 0, guard: true, says: '¿Y si vuelve la Bruma?', rule: { part: 'benefit', value: 0, equal: true } },
      { kind: 1, guard: true, says: 'Los toques fuertes, no, por favor.', rule: { part: 'channel', value: 0, equal: false } },
      { kind: 2, guard: true, says: 'Solo acudo si se me nombra con honor.', rule: { part: 'hook', value: 0, equal: true } },
      { kind: 3, guard: true, says: 'Quiero una orden clara.', rule: { part: 'call', value: 0, equal: true } },
      { kind: 0, guard: true, says: 'Si tengo que leer, me duermo.', rule: { part: 'channel', value: 1, equal: false } },
      { kind: 1, guard: true, says: 'Solo me levanto si alguien canta.', rule: { part: 'channel', value: 2, equal: true } },
    ],
    out: '¡A la orden!',
    stay: 'Me quedo.',
  },
  final: {
    title: 'Pregón del reino',
    options: {
      hook: ['¡Valcreo, el Prisma ha vuelto!', '¡Atención, atención!', '¡Escuchad, por favor!'],
      benefit: ['Vuelven la luz y los colores', 'Habrá fiesta mañana', 'Lo manda la reina'],
      call: ['Venid a la torre del Prisma', 'Ya os avisaremos', 'Venid cuando podáis'],
      channel: ['Cuerno del reino', 'Carteles', 'Trovadores'],
    },
    people: [
      { kind: 0, guard: false, says: '¿Qué ha pasado en el reino?', rule: { part: 'hook', value: 0, equal: true } },
      { kind: 1, guard: false, says: '¿Volverán los colores?', rule: { part: 'benefit', value: 0, equal: true } },
      { kind: 2, guard: true, says: '¿Adónde tengo que ir?', rule: { part: 'call', value: 0, equal: true } },
      { kind: 3, guard: false, says: 'Vivo lejos: solo oigo el cuerno.', rule: { part: 'channel', value: 0, equal: true } },
      { kind: 0, guard: false, says: 'No sé leer.', rule: { part: 'channel', value: 1, equal: false } },
      { kind: 1, guard: false, child: true, says: 'Las canciones largas me aburren.', rule: { part: 'channel', value: 2, equal: false } },
    ],
    out: '¡Salgo!',
    stay: 'Me quedo.',
  },
};

type Sel = Record<Part, number | null>;

function convinced(p: Person, sel: Sel): boolean {
  const v = sel[p.rule.part];
  if (v === null) return false;
  return p.rule.equal ? v === p.rule.value : v !== p.rule.value;
}

/** Combinación que convence a los seis (búsqueda exhaustiva: 81 combinaciones). */
function solve(level: Level): Sel {
  let best: Sel = { hook: 0, benefit: 0, call: 0, channel: 0 };
  let bestN = -1;
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (let c = 0; c < 3; c++) for (let d = 0; d < 3; d++) {
    const s: Sel = { hook: a, benefit: b, call: c, channel: d };
    const n = level.people.filter((p) => convinced(p, s)).length;
    if (n > bestN) { bestN = n; best = s; }
  }
  return best;
}

const PLAZA_W = 472, PLAZA_H = 124, CELL_W = PLAZA_W / 3, CELL_H = PLAZA_H / 2;

let styleInjected = false;
function injectStyle() {
  if (styleInjected) return;
  styleInjected = true;
  const s = document.createElement('style');
  s.textContent = `
.mg10-plaza { position:relative; width:${PLAZA_W}px; height:${PLAZA_H}px; flex:none; }
.mg10-bubble { position:absolute; width:${CELL_W - 46}px; height:${CELL_H - 8}px; box-sizing:border-box; padding:3px 6px; background:var(--paper); color:var(--text-ink); border:2px solid var(--paper-shadow); border-radius:8px; font:600 12px/14px var(--font); overflow:hidden; display:flex; align-items:center; }
.mg10-bubble.out { background:#CFF2DC; border-color:var(--mint); }
.mg10-bubble.stay { background:#E8E0F2; border-color:var(--border-lilac); }
.mg10-rows { display:flex; flex-direction:column; gap:4px; }
.mg10-row { display:flex; gap:6px; align-items:center; }
.mg10-label { width:74px; flex:none; font:700 15px/18px var(--font); color:var(--gold); }
.mg10-opt { width:126px; min-height:64px; height:64px; padding:2px 6px; font:600 14px/17px var(--font); text-align:center; }
.mg10-bottom { display:flex; gap:10px; align-items:center; justify-content:center; }
.mg10-bottom .mg-note { flex:1; font-size:14px; line-height:18px; }
`;
  document.head.appendChild(s);
}

export const create: GameFactory = (env): MiniGame => {
  injectStyle();
  const level = LEVELS[env.skin];
  const sel: Sel = { hook: null, benefit: null, call: null, channel: null };
  // Estado de la vista previa: null = sin pregonar; true/false = sale/se queda.
  let reaction: (boolean | null)[] = level.people.map(() => null);
  let celebrating = false;
  let runToken = 0;

  const root = h('div', 'mg-root mg10');
  const plaza = h('div', 'mg10-plaza');
  const pb = board(PLAZA_W, PLAZA_H, 2, 'mg-canvas pix');
  pb.canvas.removeAttribute('data-activity');
  plaza.appendChild(pb.canvas);
  const bubbles = level.people.map((p, i) => {
    const b = h('div', 'mg10-bubble', p.says);
    b.style.left = `${(i % 3) * CELL_W + 42}px`;
    b.style.top = `${Math.floor(i / 3) * CELL_H + 4}px`;
    plaza.appendChild(b);
    if (env.visualHelp) { const n = h('span', 'mg-num', String(i + 1)); n.style.left = `${(i % 3) * CELL_W + 4}px`; n.style.top = `${Math.floor(i / 3) * CELL_H + 2}px`; n.style.color = PAL.light; plaza.appendChild(n); }
    return b;
  });
  root.appendChild(plaza);

  const optBtns = {} as Record<Part, HTMLButtonElement[]>;
  const rows = h('div', 'mg10-rows');
  root.appendChild(rows);
  for (const part of PARTS) {
    const row = h('div', 'mg10-row', undefined, { role: 'group', 'aria-label': PART_LABEL[part] });
    row.appendChild(h('div', 'mg10-label', PART_LABEL[part]));
    optBtns[part] = level.options[part].map((text, k) => {
      const b = h('button', 'mg-piece mg10-opt', text, { type: 'button', 'aria-pressed': 'false' });
      b.addEventListener('click', () => choose(part, k));
      return b;
    });
    // Solo cambia el orden visible (fijo por ambientación) para que la opción
    // adecuada no esté siempre en la misma columna; la lógica usa el índice k.
    const shift = (PARTS.indexOf(part) + ({ a: 1, b: 2, final: 0 } as Record<string, number>)[env.skin]) % 3;
    for (let i = 0; i < 3; i++) row.appendChild(optBtns[part][(i + shift) % 3]);
    rows.appendChild(row);
  }

  const bottom = h('div', 'mg10-bottom');
  const noteEl = h('div', 'mg-note', 'Lee qué necesita cada vecino y monta tu pregón.');
  const shout = h('button', 'mg-btn primary', 'Pregonar', { type: 'button' });
  shout.addEventListener('click', () => { env.activity(); void proclaim(); });
  bottom.appendChild(noteEl);
  bottom.appendChild(shout);
  root.appendChild(bottom);

  // ───────────── Dibujo de la plaza ─────────────
  function drawPlaza(gather = 0) {
    const c = pb.ctx;
    pb.clear();
    const night = env.skin === 'b';
    rect(c, 0, 0, PLAZA_W, PLAZA_H, night ? '#3A3550' : '#6A5A8A');
    rect(c, 0, CELL_H - 4, PLAZA_W, 4, PAL.stoneDark);
    rect(c, 0, PLAZA_H - 4, PLAZA_W, 4, PAL.stoneDark);
    if (gather > 0) {
      // Plaza llena: los que salen se reúnen alrededor de la fuente.
      rect(c, 0, 0, PLAZA_W, PLAZA_H, '#B8A07A');
      for (let x = 0; x < PLAZA_W; x += 24) for (let y = (x / 24) % 2 ? 12 : 0; y < PLAZA_H; y += 24) rect(c, x, y, 22, 10, '#C8B08A');
      disc(c, PLAZA_W / 2, PLAZA_H / 2 + 10, 26, PAL.stone);
      disc(c, PLAZA_W / 2, PLAZA_H / 2 + 10, 20, PAL.water);
      rect(c, PLAZA_W / 2 - 2, PLAZA_H / 2 - 20, 4, 26, PAL.waterLight);
      const outs = level.people.map((p, i) => ({ p, i })).filter(({ p }) => convinced(p, sel));
      outs.forEach(({ p, i }, k) => {
        const home = { x: (i % 3) * CELL_W + 8, y: Math.floor(i / 3) * CELL_H + 18 };
        const side = k % 2 ? 1 : -1;
        const dest = { x: PLAZA_W / 2 + side * (50 + Math.floor(k / 2) * 34) - 12, y: 52 };
        const x = home.x + (dest.x - home.x) * gather, y = home.y + (dest.y - home.y) * gather;
        drawVillager(c, p.kind, x, y, p.child ? 1.2 : 1.6, true, p.guard);
      });
      return;
    }
    level.people.forEach((p, i) => {
      const x = (i % 3) * CELL_W, y = Math.floor(i / 3) * CELL_H;
      const r = reaction[i];
      // casa o garita con puerta
      rect(c, x + 2, y + 12, 38, CELL_H - 16, p.guard ? PAL.stone : PAL.paperShadow);
      poly(c, [[x, y + 13], [x + 21, y + 2], [x + 42, y + 13]], p.guard ? PAL.stoneDark : PAL.woodDark);
      rect(c, x + 10, y + 22, 22, CELL_H - 26, r === true ? PAL.amber : PAL.woodDark);
      const sc = p.child ? 1 : 1.35;
      const vx = x + 21 - 8 * sc, vy = y + CELL_H - 4 - 24 * sc;
      if (r === true) {
        drawVillager(c, p.kind, vx, vy, sc, true, p.guard);
        c.globalAlpha = 0.5; disc(c, x + 21, y + 8, 5, PAL.gold); c.globalAlpha = 1;
      } else {
        drawVillager(c, p.kind, vx, vy, sc, false, p.guard, r === false);
      }
    });
  }

  function refreshBubbles() {
    level.people.forEach((p, i) => {
      const r = reaction[i];
      bubbles[i].classList.toggle('out', r === true);
      bubbles[i].classList.toggle('stay', r === false);
      bubbles[i].textContent = r === null ? p.says : `${r ? level.out : level.stay} ${p.says}`;
      bubbles[i].style.visibility = celebrating ? 'hidden' : 'visible';
    });
  }

  function refreshButtons() {
    for (const part of PARTS) optBtns[part].forEach((b, k) => {
      const on = sel[part] === k;
      b.classList.toggle('selected', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }

  function clearGhost() { root.querySelectorAll('.mg-ghost').forEach((e) => e.classList.remove('mg-ghost')); }

  function choose(part: Part, k: number) {
    env.activity();
    clearGhost();
    if (sel[part] === k) return;
    sel[part] = k;
    runToken++;
    reaction = level.people.map(() => null);
    env.sfx('UI_SELECT');
    env.hint(null);
    refreshButtons();
    refreshBubbles();
    drawPlaza();
  }

  async function proclaim() {
    if (PARTS.some((p) => sel[p] === null)) {
      env.sfx('UI_HINT');
      const miss = PARTS.filter((p) => sel[p] === null).map((p) => PART_LABEL[p].toLowerCase());
      env.hint(`Al pregón le falta: ${miss.join(', ')}.`);
      return;
    }
    const token = ++runToken;
    clearGhost();
    env.sfx('PREVIEW_START');
    reaction = level.people.map(() => null);
    refreshBubbles();
    drawPlaza();
    for (let i = 0; i < level.people.length; i++) {
      if (!env.reducedMotion) await sleep(280);
      if (token !== runToken) return;
      reaction[i] = convinced(level.people[i], sel);
      if (!env.reducedMotion) { refreshBubbles(); drawPlaza(); }
    }
    refreshBubbles();
    drawPlaza();
    const n = reaction.filter(Boolean).length;
    if (n === level.people.length) { env.sfx('PUZZLE_COMPLETE'); env.hint(null); }
    else env.hint(n === 0 ? 'Nadie ha salido aún. Lee qué pide cada vecino en su bocadillo.' : 'Fíjate en lo que pide quien se ha quedado: cambia la pieza que le falta.');
  }

  function quality(): number {
    const n = level.people.filter((p) => convinced(p, sel)).length;
    return Math.min(100, round1(16.7 * n));
  }
  const isComplete = () => PARTS.every((p) => sel[p] !== null);

  function reset() {
    runToken++;
    for (const p of PARTS) sel[p] = null;
    reaction = level.people.map(() => null);
    celebrating = false;
    clearGhost();
    env.hint(null);
    refreshButtons();
    refreshBubbles();
    drawPlaza();
  }

  reset();
  // Mano sobre la primera opción de «Saludo».
  demoHand(root, 10 + 74 + 6 + 50, 10 + PLAZA_H + 10 + 30, env);

  return {
    el: root,
    showExample() {
      clearGhost();
      const s = solve(level);
      for (const part of PARTS) optBtns[part][s[part]!].classList.add('mg-ghost');
    },
    resetPiece: reset,
    quality,
    isComplete,
    async celebrate(signal) {
      runToken++;
      celebrating = true;
      refreshBubbles();
      const start = performance.now();
      if (env.reducedMotion) drawPlaza(1);
      else {
        while (!signal.skipped) {
          const t = Math.min(1, (performance.now() - start) / 1200);
          drawPlaza(Math.max(0.001, 1 - (1 - t) * (1 - t)));
          if (t >= 1) break;
          await sleep(16, signal);
        }
        drawPlaza(1);
      }
      await sleep(env.reducedMotion ? 0 : 900, signal);
      celebrating = false;
      reaction = level.people.map((p) => convinced(p, sel));
      refreshBubbles();
      drawPlaza();
    },
    destroy() { runToken++; root.remove(); },
  };
};
