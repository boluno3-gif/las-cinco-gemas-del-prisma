// MG01 «El hilo de la leyenda» · Mago (C01) · plantilla T01 «Decidir y ver consecuencias».
// Tres viñetas; en cada una, dos cartas. Cada carta indica con qué cartas previas
// enlaza (`follows`) y, en la última viñeta, si cierra el problema (`closes`).
// Calidad = 33,3 (v2 sigue a v1) + 33,3 (v3 sigue a v2) + 33,4 (v3 cierra).
import type { GameFactory, GameEnv, MiniGame } from './types';
import type { SkinId } from '../content/story';
import { h, board, animate, sleep, demoHand, round1 } from './common';
import { PAL, rect, disc, poly } from '../art/pixel';
import { drawHero, drawVillager, drawGuardian, drawGrisvald, drawGem } from '../art/sprites';

type Ctx = CanvasRenderingContext2D;

interface Card {
  id: string;
  text: string;
  icon: string;
  follows: string[];   // cartas de la viñeta anterior con las que enlaza
  closes?: boolean;    // solo viñeta 3
}
interface Panel { lead: string; cards: [Card, Card] }

const STORIES: Record<SkinId, { title: string; panels: [Panel, Panel, Panel]; hintOpen1: string; hintOpen2: string; hintClose: string }> = {
  a: {
    title: 'La leyenda del Prisma',
    panels: [
      { lead: 'La Bruma llegó…', cards: [
        { id: 'a1', text: 'y los vecinos huyeron a sus casas', icon: 'flee', follows: [] },
        { id: 'a2', text: 'y los vecinos escondieron la gema', icon: 'hide', follows: [] },
      ] },
      { lead: 'Una heroína…', cards: [
        { id: 'b1', text: 'busca la gema escondida', icon: 'seek', follows: ['a2'] },
        { id: 'b2', text: 'pide ayuda a los vecinos', icon: 'ask', follows: ['a1'] },
      ] },
      { lead: 'Al final…', cards: [
        { id: 'c1', text: 'la luz vuelve a la plaza', icon: 'light', follows: ['b1', 'b2'], closes: true },
        { id: 'c2', text: 'la heroína se marcha sola', icon: 'leave', follows: ['b1'], closes: false },
      ] },
    ],
    hintOpen1: 'La historia queda abierta: ¿qué tiene que ver la viñeta 2 con lo que pasó en la viñeta 1?',
    hintOpen2: 'La historia queda abierta: ¿la viñeta 3 sigue a lo que hizo la heroína?',
    hintClose: 'La historia queda abierta: ¿quién resuelve lo que pasó con la Bruma?',
  },
  b: {
    title: 'La historia del guardián',
    panels: [
      { lead: 'Hace mucho, el guardián…', cards: [
        { id: 'a1', text: 'vigilaba el puente del pueblo', icon: 'bridge', follows: [] },
        { id: 'a2', text: 'dormía bajo el musgo', icon: 'moss', follows: [] },
      ] },
      { lead: 'Un día, los niños…', cards: [
        { id: 'b1', text: 'cruzaron el puente para saludarle', icon: 'kids', follows: ['a1'] },
        { id: 'b2', text: 'le despertaron con canciones', icon: 'song', follows: ['a2'] },
      ] },
      { lead: 'Desde entonces…', cards: [
        { id: 'c1', text: 'el guardián cuida de ellos con cariño', icon: 'care', follows: ['b1', 'b2'], closes: true },
        { id: 'c2', text: 'el guardián se queda solo en su roca', icon: 'alone', follows: ['b2'], closes: false },
      ] },
    ],
    hintOpen1: 'La historia queda abierta: ¿qué tiene que ver la viñeta 2 con lo que hacía el guardián?',
    hintOpen2: 'La historia queda abierta: ¿la viñeta 3 sigue a lo que hicieron los niños?',
    hintClose: 'La historia queda abierta: ¿recuerda el guardián para quién trabaja?',
  },
  final: {
    title: 'La historia de Grisvald',
    panels: [
      { lead: 'Grisvald, de joven…', cards: [
        { id: 'a1', text: 'pintaba vidrieras de colores', icon: 'glass', follows: [] },
        { id: 'a2', text: 'tallaba juguetes de madera', icon: 'toy', follows: [] },
      ] },
      { lead: 'Los niños del reino…', cards: [
        { id: 'b1', text: 'miraban la luz de sus vidrieras', icon: 'look', follows: ['a1'] },
        { id: 'b2', text: 'jugaban con sus juguetes', icon: 'play', follows: ['a2'] },
      ] },
      { lead: 'Al final…', cards: [
        { id: 'c1', text: 'Grisvald vuelve a crear con alegría', icon: 'create', follows: ['b1', 'b2'], closes: true },
        { id: 'c2', text: 'Grisvald guarda sus herramientas', icon: 'tools', follows: ['b1', 'b2'], closes: false },
      ] },
    ],
    hintOpen1: 'La historia queda abierta: ¿qué tiene que ver la viñeta 2 con lo que hacía Grisvald?',
    hintOpen2: 'La historia queda abierta: ¿la viñeta 3 sigue a lo que hicieron los niños?',
    hintClose: 'La historia queda abierta: ¿recuerda Grisvald lo que le gustaba crear?',
  },
};

const PW = 148, PH = 108;

let styleInjected = false;
function injectStyle() {
  if (styleInjected) return;
  styleInjected = true;
  const s = document.createElement('style');
  s.textContent = `
.mg01-title { text-align:center; font:700 18px/22px var(--font); color:var(--gold); }
.mg01-thread { display:block; margin:0 auto; }
.mg01-cols { display:flex; gap:12px; justify-content:center; }
.mg01-col { width:${PW}px; display:flex; flex-direction:column; gap:6px; }
.mg01-panel { position:relative; width:${PW}px; height:${PH}px; }
.mg01-panel canvas { border:3px solid var(--border-lilac); box-sizing:content-box; margin:-3px; }
.mg01-panel.locked canvas { opacity:.45; }
.mg01-lead { text-align:center; font:700 15px/18px var(--font); color:var(--gold); min-height:18px; }
.mg01-card { width:${PW}px; min-height:92px; font:600 15px/19px var(--font); text-align:center; }
.mg01-card[disabled] { opacity:.4; cursor:default; }
.mg01-note { text-align:center; }
`;
  document.head.appendChild(s);
}

// ───────────────────────────── Dibujo de viñetas ─────────────────────────────
function background(ctx: Ctx, skin: SkinId, grey: boolean) {
  if (skin === 'a') {
    rect(ctx, 0, 0, PW, PH, grey ? '#4A4660' : '#5C3394');
    rect(ctx, 0, 30, PW, 30, grey ? '#5E5A74' : '#B26AC9');
    rect(ctx, 0, 84, PW, PH - 84, grey ? '#5E5774' : PAL.grassDark);
    rect(ctx, 0, 84, PW, 3, grey ? '#7A7590' : PAL.grass);
  } else if (skin === 'b') {
    rect(ctx, 0, 0, PW, PH, grey ? '#4A4660' : '#2C5E3D');
    rect(ctx, 0, 20, PW, 40, grey ? '#55516A' : PAL.leaf);
    rect(ctx, 0, 84, PW, PH - 84, grey ? '#5E5774' : '#3F3A2E');
    rect(ctx, 0, 84, PW, 3, grey ? '#7A7590' : PAL.grass);
  } else {
    rect(ctx, 0, 0, PW, PH, grey ? '#3A3550' : PAL.deep);
    rect(ctx, 0, 84, PW, PH - 84, grey ? '#4A4660' : PAL.panel);
    rect(ctx, 0, 84, PW, 3, grey ? '#6A6680' : PAL.violet);
  }
}

function house(ctx: Ctx, x: number, y: number, open: boolean) {
  rect(ctx, x, y + 14, 34, 30, PAL.paperShadow);
  poly(ctx, [[x - 3, y + 15], [x + 17, y], [x + 37, y + 15]], PAL.woodDark);
  rect(ctx, x + 12, y + 26, 10, 18, open ? PAL.amber : PAL.woodDark);
}

function mistBlobs(ctx: Ctx, t: number) {
  ctx.globalAlpha = 0.55 * t;
  for (const [x, y, r] of [[20, 70, 14], [52, 76, 16], [90, 72, 15], [124, 78, 14]] as const) disc(ctx, x, y, r, PAL.mist);
  ctx.globalAlpha = 1;
}

function rays(ctx: Ctx, cx: number, cy: number, t: number, color: string) {
  ctx.globalAlpha = 0.5 * t;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    poly(ctx, [[cx, cy], [cx + Math.cos(a - 0.12) * 60, cy + Math.sin(a - 0.12) * 60], [cx + Math.cos(a + 0.12) * 60, cy + Math.sin(a + 0.12) * 60]], color);
  }
  ctx.globalAlpha = 1;
}

function note(ctx: Ctx, x: number, y: number) {
  rect(ctx, x, y, 2, 9, PAL.gold); disc(ctx, x - 1, y + 9, 3, PAL.gold); rect(ctx, x, y, 6, 2, PAL.gold);
}

/** Dibuja la viñeta con la consecuencia de la carta. t: 0..1 (progreso de la animación). */
function drawPanel(ctx: Ctx, env: GameEnv, card: Card | null, t: number) {
  const skin = env.skin;
  const e = 1 - (1 - t) * (1 - t);
  if (!card) {
    background(ctx, skin, true);
    ctx.fillStyle = PAL.secondary;
    ctx.font = '700 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', PW / 2, PH / 2 + 10);
    return;
  }
  const greyIcons = ['flee', 'hide', 'leave', 'moss', 'alone', 'tools'];
  background(ctx, skin, greyIcons.includes(card.icon));
  const slide = Math.round((1 - e) * 24);
  switch (card.icon) {
    // ── Ambientación a: leyenda del Prisma
    case 'flee':
      house(ctx, 8, 40, false); house(ctx, 104, 40, false);
      drawVillager(ctx, 0, 54 + slide, 58, 1, false, false, true);
      drawVillager(ctx, 1, 76 - slide, 58, 1, false, false, true);
      mistBlobs(ctx, e);
      break;
    case 'hide':
      rect(ctx, 54, 64, 40, 22, PAL.wood); rect(ctx, 54, 64, 40, 4, PAL.woodDark);
      drawGem(ctx, 'amber', 74, 40 + Math.round(e * 24), 6);
      drawVillager(ctx, 2, 20, 56, 1, false, false, true);
      drawVillager(ctx, 3, 108, 56, 1, false, false, true);
      mistBlobs(ctx, 0.6);
      break;
    case 'seek':
      drawHero(ctx, env.hero, 16 + Math.round(e * 30), 50, 1.4, 'idle');
      rect(ctx, 96, 70, 34, 16, PAL.wood); rect(ctx, 96, 70, 34, 3, PAL.woodDark);
      ctx.globalAlpha = e; drawGem(ctx, 'amber', 113, 60, 5); ctx.globalAlpha = 1;
      break;
    case 'ask':
      house(ctx, 96, 40, true);
      drawHero(ctx, env.hero, 18, 50, 1.4, 'use');
      drawVillager(ctx, 0, 62 + slide, 58, 1, e > 0.9);
      drawVillager(ctx, 1, 82 + slide, 58, 1, e > 0.9);
      break;
    case 'light':
      rays(ctx, PW / 2, 26, e, PAL.amber);
      disc(ctx, PW / 2, 26, 10, PAL.gold);
      drawGem(ctx, 'amber', PW / 2, 26, 6);
      drawHero(ctx, env.hero, 62, 50, 1.4, 'cheer');
      drawVillager(ctx, 0, 18, 58, 1, true); drawVillager(ctx, 1, 36, 58, 1, true);
      drawVillager(ctx, 2, 100, 58, 1, true); drawVillager(ctx, 3, 118, 58, 1, true);
      break;
    case 'leave':
      house(ctx, 8, 40, false);
      drawHero(ctx, env.hero, 70 + Math.round(e * 46), 60, 1, 'idle');
      mistBlobs(ctx, 1);
      break;
    // ── Ambientación b: el guardián
    case 'bridge':
      rect(ctx, 0, 88, PW, 20, PAL.water);
      rect(ctx, 60, 80, 88, 6, PAL.wood);
      drawGuardian(ctx, 14, 50 - slide, 1);
      break;
    case 'moss':
      drawGuardian(ctx, 50, 46, 1);
      ctx.globalAlpha = e;
      rect(ctx, 50, 44, 34, 6, PAL.grass);
      ctx.fillStyle = PAL.light; ctx.font = '700 14px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('z z', 92, 40);
      ctx.globalAlpha = 1;
      break;
    case 'kids':
      rect(ctx, 0, 88, PW, 20, PAL.water);
      rect(ctx, 0, 80, PW, 6, PAL.wood);
      drawGuardian(ctx, 104, 42, 1, e > 0.9);
      drawVillager(ctx, 1, 10 + Math.round(e * 30), 66, 0.75, true);
      drawVillager(ctx, 3, 30 + Math.round(e * 30), 66, 0.75, true);
      break;
    case 'song':
      drawGuardian(ctx, 92, 44, 1, e > 0.9);
      drawVillager(ctx, 0, 14, 66, 0.75, true); drawVillager(ctx, 2, 34, 66, 0.75, true);
      ctx.globalAlpha = e; note(ctx, 56, 30 - slide / 2); note(ctx, 74, 20 - slide / 2); ctx.globalAlpha = 1;
      break;
    case 'care':
      drawGuardian(ctx, 56, 44, 1, true);
      drawVillager(ctx, 0, 18 - slide, 66, 0.75, true); drawVillager(ctx, 1, 36 - slide, 66, 0.75, true);
      drawVillager(ctx, 2, 98 + slide, 66, 0.75, true); drawVillager(ctx, 3, 116 + slide, 66, 0.75, true);
      ctx.globalAlpha = e; disc(ctx, 73, 22, 5, PAL.coral); disc(ctx, 79, 22, 5, PAL.coral);
      poly(ctx, [[68, 24], [84, 24], [76, 33]], PAL.coral); ctx.globalAlpha = 1;
      break;
    case 'alone':
      rect(ctx, 46, 74, 56, 12, PAL.stoneDark);
      drawGuardian(ctx, 57, 36 + slide / 2, 1);
      break;
    // ── Ambientación final: Grisvald
    case 'glass': {
      const cols = [PAL.gemRuby, PAL.gemSapphire, PAL.gemEmerald, PAL.gemAmber];
      rect(ctx, 80, 14, 48, 62, PAL.stoneDark);
      for (let i = 0; i < 4; i++) {
        ctx.globalAlpha = i / 4 < e ? 1 : 0.2;
        rect(ctx, 84 + (i % 2) * 21, 18 + Math.floor(i / 2) * 28, 19, 26, cols[i]);
      }
      ctx.globalAlpha = 1;
      drawGrisvald(ctx, 30, 50, 1, true);
      break;
    }
    case 'toy':
      drawGrisvald(ctx, 22, 50, 1, true);
      ctx.globalAlpha = e;
      rect(ctx, 80, 62, 36, 12, PAL.wood); rect(ctx, 108, 50, 10, 14, PAL.wood);
      rect(ctx, 82, 74, 4, 10, PAL.woodDark); rect(ctx, 108, 74, 4, 10, PAL.woodDark);
      rect(ctx, 112, 52, 2, 2, PAL.ink);
      ctx.globalAlpha = 1;
      break;
    case 'look':
      ctx.globalAlpha = 0.25 + 0.5 * e;
      poly(ctx, [[96, 10], [128, 10], [118, 86], [40, 86]], PAL.gemSapphire);
      poly(ctx, [[96, 10], [112, 10], [80, 86], [40, 86]], PAL.gemRuby);
      ctx.globalAlpha = 1;
      drawVillager(ctx, 0, 30, 66, 0.75, e > 0.9); drawVillager(ctx, 1, 52, 66, 0.75, e > 0.9); drawVillager(ctx, 2, 74, 66, 0.75, e > 0.9);
      break;
    case 'play':
      rect(ctx, 66 + slide, 70, 20, 8, PAL.wood); rect(ctx, 80 + slide, 62, 6, 9, PAL.wood);
      drawVillager(ctx, 3, 28, 66, 0.75, true); drawVillager(ctx, 0, 100, 66, 0.75, true);
      break;
    case 'create':
      rays(ctx, 74, 40, e, PAL.lilac);
      drawGrisvald(ctx, 66, 50, 1, true);
      for (const [x, y] of [[40, 30], [108, 26], [52, 60], [100, 62]] as const) { ctx.globalAlpha = e; rect(ctx, x - 1, y - 3, 2, 7, PAL.amber); rect(ctx, x - 3, y - 1, 7, 2, PAL.amber); }
      ctx.globalAlpha = 1;
      break;
    case 'tools':
      drawGrisvald(ctx, 30, 50, 1, false);
      rect(ctx, 76, 64, 46, 22, PAL.woodDark); rect(ctx, 76, 64 - Math.round((1 - e) * 10), 46, 5, PAL.wood);
      break;
  }
}

// ───────────────────────────── Minirreto ─────────────────────────────
export const create: GameFactory = (env): MiniGame => {
  injectStyle();
  const story = STORIES[env.skin];
  const choice: (Card | null)[] = [null, null, null];

  const root = h('div', 'mg-root mg01');
  root.appendChild(h('div', 'mg01-title', story.title));

  // Hilo dorado entre viñetas: continuo donde la historia enlaza.
  const thread = board(3 * PW + 24, 10, 2, 'mg01-thread');
  root.appendChild(thread.canvas);

  const cols = h('div', 'mg01-cols');
  root.appendChild(cols);
  const boards: ReturnType<typeof board>[] = [];
  const panelEls: HTMLElement[] = [];
  const cardBtns: HTMLButtonElement[][] = [];
  const runTokens = [0, 0, 0];

  story.panels.forEach((panel, i) => {
    const col = h('div', 'mg01-col');
    const pe = h('div', 'mg01-panel');
    const b = board(PW, PH, 2, 'mg-canvas pix');
    b.canvas.removeAttribute('data-activity');
    pe.appendChild(b.canvas);
    if (env.visualHelp) pe.appendChild(h('span', 'mg-num', String(i + 1)));
    col.appendChild(pe);
    col.appendChild(h('div', 'mg01-lead', panel.lead));
    const row: HTMLButtonElement[] = [];
    panel.cards.forEach((card) => {
      const bt = h('button', 'mg-piece mg01-card', card.text, { type: 'button', 'aria-pressed': 'false' });
      bt.addEventListener('click', () => pick(i, card));
      col.appendChild(bt);
      row.push(bt);
    });
    cols.appendChild(col);
    boards.push(b);
    panelEls.push(pe);
    cardBtns.push(row);
  });

  const noteEl = h('div', 'mg-note mg01-note', 'Elige una carta en cada viñeta. Puedes volver y cambiar cualquiera.');
  root.appendChild(noteEl);

  const linked = (i: 1 | 2) => !!(choice[i] && choice[i - 1] && choice[i]!.follows.includes(choice[i - 1]!.id));

  function drawThread() {
    const c = thread.ctx;
    thread.clear();
    const segs: [number, number, boolean][] = [
      [PW / 2, PW + 12 + PW / 2, linked(1)],
      [PW + 12 + PW / 2, 2 * (PW + 12) + PW / 2, linked(2)],
    ];
    for (const [x0, x1, ok] of segs) {
      if (ok) rect(c, x0, 4, x1 - x0, 2, PAL.gold);
      else for (let x = x0; x < x1; x += 10) rect(c, x, 4, 4, 2, PAL.stone);
    }
    for (let i = 0; i < 3; i++) disc(c, PW / 2 + i * (PW + 12), 5, 4, choice[i] ? PAL.gold : PAL.stone);
  }

  function refresh() {
    for (let i = 0; i < 3; i++) {
      const unlocked = i === 0 || !!choice[i - 1];
      panelEls[i].classList.toggle('locked', !unlocked);
      cardBtns[i].forEach((bt, k) => {
        const sel = choice[i]?.id === story.panels[i].cards[k].id;
        bt.disabled = !unlocked;
        bt.classList.toggle('selected', sel);
        bt.setAttribute('aria-pressed', String(sel));
      });
    }
    drawThread();
  }

  function redraw(i: number) { boards[i].clear(); drawPanel(boards[i].ctx, env, choice[i], 1); }

  function clearGhost() { root.querySelectorAll('.mg-ghost').forEach((e) => e.classList.remove('mg-ghost')); }

  function pick(i: number, card: Card) {
    if (i > 0 && !choice[i - 1]) return;
    env.activity();
    clearGhost();
    if (choice[i]?.id === card.id) return;
    choice[i] = card;
    env.sfx(isComplete() && quality() >= 100 ? 'PUZZLE_COMPLETE' : 'PIECE_PLACE');
    refresh();
    // Las viñetas posteriores se recalculan (se conservan sus cartas).
    for (let k = i + 1; k < 3; k++) redraw(k);
    const token = ++runTokens[i];
    void animate(600, (t) => { if (runTokens[i] === token) { boards[i].clear(); drawPanel(boards[i].ctx, env, card, t); } }, env);
    giveHint();
  }

  function giveHint() {
    if (choice[1] && choice[0] && !linked(1)) env.hint(story.hintOpen1);
    else if (choice[2] && choice[1] && !linked(2)) env.hint(story.hintOpen2);
    else if (choice[2] && !choice[2].closes) env.hint(story.hintClose);
    else env.hint(null);
  }

  function solution(): Card[] {
    let best: Card[] = [];
    let bestQ = -1;
    for (const a of story.panels[0].cards) for (const b of story.panels[1].cards) for (const c of story.panels[2].cards) {
      const q = (b.follows.includes(a.id) ? 1 : 0) + (c.follows.includes(b.id) ? 1 : 0) + (c.closes ? 1 : 0);
      if (q > bestQ) { bestQ = q; best = [a, b, c]; }
    }
    return best;
  }

  function quality(): number {
    let q = 0;
    if (linked(1)) q += 33.3;
    if (linked(2)) q += 33.3;
    if (choice[2]?.closes) q += 33.4;
    return Math.min(100, round1(q));
  }

  function isComplete() { return choice.every((c) => c !== null); }

  function reset() {
    for (let i = 0; i < 3; i++) { choice[i] = null; runTokens[i]++; redraw(i); }
    clearGhost();
    env.hint(null);
    refresh();
  }

  reset();
  // Mano demostrativa sobre la primera carta de la primera viñeta.
  demoHand(root, 10 + PW / 2 - 14, 10 + 22 + 10 + 10 + 10 + PH + 6 + 18 + 6 + 20, env);

  return {
    el: root,
    showExample() {
      clearGhost();
      const sol = solution();
      sol.forEach((card, i) => {
        const k = story.panels[i].cards.findIndex((c) => c.id === card.id);
        cardBtns[i][k].classList.add('mg-ghost');
      });
    },
    resetPiece: reset,
    quality,
    isComplete,
    async celebrate(signal) {
      // Las tres viñetas se reproducen seguidas como una pequeña película.
      for (let i = 0; i < 3; i++) { boards[i].clear(); drawPanel(boards[i].ctx, env, null, 1); }
      for (let i = 0; i < 3; i++) {
        if (signal.skipped) break;
        await animate(700, (t) => { boards[i].clear(); drawPanel(boards[i].ctx, env, choice[i], t); }, env, signal);
        await sleep(env.reducedMotion ? 0 : 350, signal);
      }
      for (let i = 0; i < 3; i++) redraw(i);
    },
    destroy() { runTokens.forEach((_, i) => runTokens[i]++); root.remove(); },
  };
};
