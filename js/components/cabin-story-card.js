// The story card (docs/SANTA-POLISH-1212.md 10-2): the moments that decide the story are asked on a card of their own,
// set apart from the games' cards. Thick cream letter paper with a deckled edge and a thin gold rule inside it, a sprig of
// holly on its top left corner and Santa's wax seal on its bottom right, the title on the village's red ribbon; Santa's
// words in his hand; each choice a paper card of its own with a little paper picture, side by side (one above the other on
// a phone); the smaller ways out ("再逛逛", "我想先多了解荷莉") as paper slips underneath. When he mentions Holly, an old
// instant photo of her smallest hat and the snow globe slides in beside his words. Everything is paper (paper-art.js),
// cut once; colours from the village's own swatches, the red kept to the ribbon, the seal and the one slip to press.
import { holly, paperFilter, paperLayer, shape } from './paper-art.js';
import { star } from './paper-props.js';
import { banner } from './cabin-banner.js';
import { ADVENT_ART, CLUE_ART, GOAL_ART } from './cabin-clue-art.js';

const PAPER = { paper: { scale: .55, grain: .45, shadow: .22 }, eager: true };
const CREAM = '#fbf3df', CREAM_DEEP = '#ecdcb9', GOLD = '#d9a93c', GOLD_DARK = '#b98a3c', RED = '#b5443c', RED_DARK = '#8f3530', INK = '#3b2a24', SNOW = '#fbf8f1', SKY = '#cfe0ea', WOOD = '#9c7f64';
const element = (tag, className, parent, text) => { const node = document.createElement(tag); node.className = className; if (text) node.textContent = text; parent?.append(node); return node; };

// The card's paper, 600 × 520 (stretched to the card): a deckled sheet on a darker one a little below, a thin gold rule.
function sheet(g) {
  const edge = 'M14 12C120 6 260 10 400 7 470 6 540 9 588 13 593 90 590 200 592 300 594 400 590 460 587 508 480 514 330 510 200 513 120 515 50 512 13 508 9 420 12 300 10 200 8 100 14 12Z';
  shape('path', { d: edge, fill: CREAM_DEEP, transform: 'translate(3 7)' }, g);
  shape('path', { d: edge, fill: CREAM }, g);
  shape('path', { d: 'M34 32H566V488H34Z', fill: 'none', stroke: GOLD, 'stroke-width': 1.6, opacity: .7 }, g);
}
// Its corners, each its own picture so they keep their shape whatever the card's size: holly, and Santa's wax seal.
const corner = g => { holly(g, 38, 34, .9); };
function seal(g) {
  shape('circle', { cx: 40, cy: 40, r: 30, fill: RED_DARK }, g); shape('circle', { cx: 40, cy: 40, r: 23, fill: RED }, g);
  shape('path', { d: 'M40 24L44.6 35.4 57 36.2 47.4 44 50.6 56 40 49.4 29.4 56 32.6 44 23 36.2 35.4 35.4Z', fill: RED_DARK }, g);
  for (const [x, y] of [[12, 30], [68, 48], [18, 62]]) shape('circle', { cx: x, cy: y, r: 4.5, fill: RED_DARK }, g);
}
// A choice's own card, 200 × 160 (stretched): a cut slip on a darker one, as the village's paper buttons are.
function slip(g) {
  const body = 'M12 10C60 6 140 7 188 10 194 11 197 16 196 26 194 60 195 100 196 134 197 144 192 149 184 150 130 153 70 152 14 150 6 149 3 144 4 134 6 100 5 60 4 26 3 16 6 11 12 10Z';
  shape('path', { d: body, fill: '#d9c6a0', transform: 'translate(0 5)' }, g);
  shape('path', { d: body, fill: '#fffaf0' }, g);
}

// The little pictures, 40 × 40, cut in the clue book's way (cabin-clue-art.js): the register and its pen (helping), the
// signpost (home), a wish star, a name tag on next season's hook, the wishes themselves, and Holly's old photo.
const DRAW = {
  help: GOAL_ART.join,
  home: g => { GOAL_ART.endings(g); for (const [x, y] of [[9, 35], [14, 37.5], [27, 36], [32, 38.5]]) shape('ellipse', { cx: x, cy: y, rx: 1.6, ry: 1, fill: '#c9b48c' }, g); },
  wish: g => { star(g, 20, 21, 11, GOLD); star(g, 8, 10, 4, '#f1d27a'); star(g, 33, 9, 3.4, '#f1d27a'); for (const [x, y] of [[31, 30], [9, 30], [34, 20]]) shape('circle', { cx: x, cy: y, r: 1.2, fill: GOLD_DARK }, g); },
  stay: g => {
    shape('path', { d: 'M20 4V10', fill: 'none', stroke: RED, 'stroke-width': 1.6 }, g);
    shape('path', { d: 'M11 12H29L32 16V33L29 36H11L8 33V16Z', fill: '#e6d3ad', stroke: '#c4ab80', 'stroke-width': 1 }, g);
    shape('circle', { cx: 20, cy: 15, r: 1.8, fill: '#fffaf0', stroke: '#c4ab80', 'stroke-width': .8 }, g);
    star(g, 20, 25, 6.5, GOLD);
    shape('path', { d: 'M5 38H35', fill: 'none', stroke: WOOD, 'stroke-width': 1.4, 'stroke-linecap': 'round' }, g);
  },
  sleigh: ADVENT_ART.sleigh ?? CLUE_ART.route,
  snow: g => {
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = 20 + Math.cos(a) * 14, y = 20 + Math.sin(a) * 14; shape('path', { d: `M20 20L${x} ${y}`, fill: 'none', stroke: '#7cb8ec', 'stroke-width': 2.4, 'stroke-linecap': 'round' }, g); const bx = 20 + Math.cos(a) * 9, by = 20 + Math.sin(a) * 9; for (const s of [-1, 1]) { const b = a + s * .7; shape('path', { d: `M${bx} ${by}L${bx + Math.cos(b) * 4.5} ${by + Math.sin(b) * 4.5}`, fill: 'none', stroke: '#7cb8ec', 'stroke-width': 1.8, 'stroke-linecap': 'round' }, g); } }
    shape('circle', { cx: 20, cy: 20, r: 2.6, fill: SNOW, stroke: '#7cb8ec', 'stroke-width': 1.2 }, g);
  },
  gift: CLUE_ART.parcel,
  blessing: g => {
    shape('path', { d: 'M20 4C11 4 7 11 8 17 9 23 15 26 17 29H23C25 26 31 23 32 17 33 11 29 4 20 4Z', fill: RED }, g);
    shape('path', { d: 'M20 4C17 8 16 14 17 29M20 4C23 8 24 14 23 29', fill: 'none', stroke: '#f1d27a', 'stroke-width': 1.4 }, g);
    shape('path', { d: 'M17 29L18 32M23 29L22 32', fill: 'none', stroke: WOOD, 'stroke-width': 1 }, g);
    shape('rect', { x: 16.5, y: 32, width: 7, height: 5, rx: 1, fill: '#b08d5c' }, g);
  },
};
// Holly's old instant photo (an aside, 120 × 140): her smallest hat on the snow globe's shelf, a strip of tape on top.
function polaroid(g) {
  const p = shape('g', { transform: 'rotate(-5 60 70)' }, g);
  shape('rect', { x: 14, y: 12, width: 92, height: 112, rx: 2, fill: '#fffdf6', stroke: '#d9c6a0', 'stroke-width': 1 }, p);
  shape('rect', { x: 22, y: 20, width: 76, height: 72, fill: SKY }, p);
  shape('path', { d: 'M22 76H98V92H22Z', fill: '#c9a87e' }, p);
  shape('circle', { cx: 74, cy: 62, r: 15, fill: '#eef6fb', stroke: '#b9d3e2', 'stroke-width': 1.4 }, p); shape('path', { d: 'M62 74H86V80H62Z', fill: '#8a6247' }, p);
  shape('path', { d: 'M68 66L74 58 80 66Z', fill: '#c96b5c' }, p);
  shape('path', { d: 'M30 76C31 66 38 56 47 57 51 57.5 53 61 51.5 65 49 63 46 64 45 67 44 70 46 74 48 76Z', fill: RED }, p);
  shape('rect', { x: 27, y: 74, width: 24, height: 6, rx: 3, fill: SNOW }, p); shape('circle', { cx: 51.5, cy: 66, r: 3.2, fill: SNOW }, p);
  shape('path', { d: 'M30 104Q45 100 60 104', fill: 'none', stroke: '#3f6653', 'stroke-width': 1.6, 'stroke-linecap': 'round' }, p);
  shape('path', { d: 'M44 6H76V18H44Z', fill: '#efe0b8', opacity: .9 }, g);
}

// A picture as a background image, cut the first time it is wanted and kept (as the clue book does).
const pictures = new Map();
function picture(key, draw, viewBox = '0 0 40 40', size = 120) {
  if (!pictures.has(key)) {
    const svg = shape('svg', { viewBox, width: size, height: size });
    draw(shape('g', { filter: paperFilter(svg, `story-art-${key}`, { scale: .25, grain: .4, shadow: .3 }) }, svg));
    pictures.set(key, `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}")`);
  }
  return pictures.get(key);
}
export const storyIcon = name => picture(name, DRAW[name] ?? DRAW.wish);

// `title`: [English, Chinese] for the ribbon. `set` fills it: Santa's `line`; an `aside` ({ text, photo }) beside it;
// `options` ([{ text, sub, icon, onPick }]: the choices, as cards); `more` ([{ text, tone, onPick }]: 'quiet' (cream),
// 'red' (the one to press), 'holly' (green)). Returns { node, set, retitle, close }.
export function storyCard(parent, { title, label, className = '', onClose = () => {} }) {
  const node = element('article', `cabin-letter story-card ${className}`.trim(), parent); node.setAttribute('aria-label', label ?? title[1]);
  paperLayer(element('div', 'story-paper', node), '0 0 600 520', '', sheet, { ...PAPER, preserveAspectRatio: 'none' });
  paperLayer(element('div', 'story-corner', node), '0 0 80 70', '', corner, PAPER);
  paperLayer(element('div', 'story-seal', node), '0 0 80 80', '', seal, PAPER);
  node.tabIndex = -1; let ribbon = banner(node, title);
  const body = element('div', 'story-body', node);
  const button = (parent, className, text) => { const each = element('button', className, parent); each.type = 'button'; if (text) each.textContent = text; return each; };
  function set({ line = '', aside = null, options = [], more = [] }) {
    body.replaceChildren();
    if (line) element('p', 'story-line', body, line);
    if (aside) {
      const row = element('div', 'story-aside', body);
      if (aside.photo) { const photo = element('span', 'story-photo', row); photo.style.backgroundImage = picture('holly-photo', polaroid, '0 0 120 140', 240); photo.setAttribute('aria-hidden', 'true'); }
      element('p', 'story-aside-words', row, aside.text);
    }
    if (options.length) {
      const list = element('div', `story-options${options.length > 2 ? ' is-many' : ''}`, body);
      options.forEach(({ text, sub, icon, onPick }, i) => {
        const card = button(list, 'story-option'); card.style.setProperty('--tilt', `${i % 2 ? .8 : -.8}deg`);
        paperLayer(element('span', 'story-option-paper', card), '0 0 200 160', '', slip, { ...PAPER, preserveAspectRatio: 'none' });
        const art = element('span', 'story-option-icon', card); art.style.backgroundImage = storyIcon(icon); art.setAttribute('aria-hidden', 'true');
        element('span', 'story-option-text', card, text); if (sub) element('small', 'story-option-sub', card, sub);
        card.addEventListener('click', onPick);
      });
    }
    if (more.length) {
      const row = element('div', 'story-more', body);
      for (const { text, tone = 'quiet', onPick } of more) button(row, tone === 'red' ? 'register-sign' : `register-sign is-quiet${tone === 'holly' ? ' is-holly' : ''}`, text).addEventListener('click', onPick);
    }
    node.focus({ preventScroll: true }); // Focus the card itself: Tab reaches the options, and nothing looks picked the moment it opens
  }
  return {
    node, set,
    retitle(next) { const fresh = banner(node, next, { before: ribbon }); ribbon.remove(); ribbon = fresh; },
    close() { node.remove(); onClose(); },
  };
}
