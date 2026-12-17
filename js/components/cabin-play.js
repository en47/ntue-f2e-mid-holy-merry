// The little games in Santa's yard. Once the camera has stepped up to a corner, paper props are laid over the scene: drag
// them (or press Enter on them) to finish the job. Each finished corner lights a star on the name board. Only one game is
// open at a time; leaving one clears its props, timers and listeners. The bigger games live in their own files.
import { paperLayer, shape } from './paper-art.js';
import { createSound } from './cabin-sound.js';
import { inked, perforated } from './cabin-paper.js';
import { snowmanGame } from './cabin-snowman.js';
import { storyCard } from './cabin-story-card.js';
import { feedGame } from './cabin-feed.js';
import { pulleyGame } from './cabin-pulley.js';
import { sleighGame } from './cabin-sleigh.js';
import { hearthGame } from './cabin-hearth.js';
import { deskGame } from './cabin-desk.js';
import { musicboxGame } from './cabin-musicbox.js';
import { globeGame } from './cabin-globe.js';
import { booksGame } from './cabin-books.js';
import { secretGame } from './cabin-secret.js';
import { wheelGame } from './cabin-wheel.js';
import { wishScene } from './cabin-finale.js';
import { endingTheatre } from './cabin-ending.js';
import { postcard } from './cabin-postcard.js';
import { GIFTS, TASKS, YARD, beckon, canChoose, canGoHome, canStay, canWatch, canWish, decided, goal, otherEnding, knowsSantas, milestone, pending, points, record, santaGoes, sideGoal, signedUp, trueMiracle } from '../services/cabin-story.js';
import { BELLS, CHAIR, DONE, GOING, JOBS } from '../data/cabin-secret.js';
import { RETURN, TALK } from '../data/cabin-talk.js';
import { ASKS, CHOICE, CORD_FALL, GLOBE, HOME, SANTA_ON_HOLLY, SIGNPOST, STAY, TRUTH, TWIST, WISH, WISHES } from '../data/cabin-finale.js';
import { PLACES, known } from './cabin-wardrobe.js';
import { readProgress, writeProgress } from '../services/cabin-progress.js';
import { mountNotebook } from './cabin-notebook.js';
import { mountBag } from './cabin-bag.js';
import { ITEM_ART } from './cabin-items.js';
import { ever, holds } from '../services/cabin-bag.js';
import { TRIM, treeCard } from './cabin-ornaments.js';
import { banner } from './cabin-banner.js';
import { TITLES } from '../data/cabin-titles.js';

const PAPER = { paper: { scale: .6, grain: .45, shadow: .2 }, eager: true };
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const element = (tag, className, parent, text) => { const node = document.createElement(tag); node.className = className; if (text) node.textContent = text; parent?.append(node); return node; };
const inside = (point, rect, pad = 0) => rect && point.x >= rect.left - pad && point.x <= rect.left + rect.width + pad && point.y >= rect.top - pad && point.y <= rect.top + rect.height + pad;

// Paper props, each drawn once in a 100 × 100 box.
const ART = {
  carrot: parent => { shape('path', { d: 'M18 30L86 52 22 70C10 62 8 38 18 30Z', fill: '#e8873c' }, parent); shape('path', { d: 'M18 34C4 22 6 10 14 6 16 18 20 24 22 30ZM16 40C0 40-2 28 4 22 10 30 14 34 18 36Z', fill: '#5f8a70' }, parent); },
  hat: parent => { shape('rect', { x: 14, y: 70, width: 72, height: 12, rx: 5, fill: '#3b2a24' }, parent); shape('rect', { x: 26, y: 22, width: 48, height: 52, rx: 5, fill: '#3b2a24' }, parent); shape('rect', { x: 26, y: 58, width: 48, height: 9, fill: '#a84a42' }, parent); },
  scarf: parent => { shape('path', { d: 'M10 30C36 42 64 42 90 30V48C64 60 36 60 10 48Z', fill: '#a84a42' }, parent); shape('path', { d: 'M58 48L70 90H54L48 50Z', fill: '#87302f' }, parent); shape('path', { d: 'M20 40v10M34 43v10M66 43v10M80 40v10', stroke: '#fbf3df', 'stroke-width': 4 }, parent); },
  hay: parent => { shape('rect', { x: 8, y: 26, width: 84, height: 54, rx: 16, fill: '#d9b36a' }, parent); shape('path', { d: 'M14 44h72M14 62h72', stroke: '#b98f48', 'stroke-width': 4 }, parent); shape('path', { d: 'M36 26v54M64 26v54', stroke: '#a8774d', 'stroke-width': 5 }, parent); },
  lichen: parent => { for (const [x, y, r] of [[34, 56, 18], [54, 46, 20], [70, 60, 16], [48, 66, 16]]) shape('circle', { cx: x, cy: y, r, fill: '#b9cfa8' }, parent); for (const [x, y] of [[40, 50], [58, 40], [66, 58]]) shape('circle', { cx: x, cy: y, r: 5, fill: '#e3edd8' }, parent); },
  // In the mailbox: Santa's letter in a cream envelope with a red seal, and a small kraft parcel tied with string and tagged.
  envelope: parent => { shape('path', { d: 'M10 28H90V78H10Z', fill: '#fbf3df' }, parent); shape('path', { d: 'M10 28L50 56 90 28', fill: 'none', stroke: '#d8c49c', 'stroke-width': 4, 'stroke-linejoin': 'round' }, parent); shape('path', { d: 'M10 78L40 52M90 78L60 52', stroke: '#e8dcc2', 'stroke-width': 3 }, parent); shape('circle', { cx: 50, cy: 56, r: 9, fill: '#b5443c' }, parent); shape('path', { d: 'M46 56h8M50 52v8', stroke: '#e6a59a', 'stroke-width': 2, 'stroke-linecap': 'round' }, parent); },
  parcel: parent => { shape('path', { d: 'M14 36H86V84H14Z', fill: '#c9a46a' }, parent); shape('path', { d: 'M14 36L24 24H76L86 36Z', fill: '#d9b98a' }, parent); shape('path', { d: 'M50 24V84M14 58H86', stroke: '#8f5a3c', 'stroke-width': 4 }, parent); shape('path', { d: 'M50 24C40 12 32 20 44 26M50 24C60 12 68 20 56 26', fill: 'none', stroke: '#8f5a3c', 'stroke-width': 3.4, 'stroke-linecap': 'round' }, parent); shape('path', { d: 'M62 64L84 66 83 80 61 78Z', fill: '#fbf3df' }, parent); shape('path', { d: 'M66 71h12', stroke: '#b5443c', 'stroke-width': 2.4, 'stroke-linecap': 'round' }, parent); },
  // The little signs that float up: a paper heart, a star.
  heart: parent => shape('path', { d: 'M50 86C20 64 8 46 14 30 20 16 40 14 50 30 60 14 80 16 86 30 92 46 80 64 50 86Z', fill: '#d9614f', stroke: '#fbf3df', 'stroke-width': 6 }, parent),
  star: parent => shape('path', { d: 'M50 8L61 36 92 38 68 58 76 90 50 72 24 90 32 58 8 38 39 36Z', fill: '#e0b04f', stroke: '#fbf3df', 'stroke-width': 5, 'stroke-linejoin': 'round' }, parent),
  // North Pole oat cake, for the reindeer's breakfast: a round biscuit flecked with oats, a bite gone.
  oats: parent => { shape('path', { d: 'M50 16A36 36 0 1 0 86 52 10 10 0 0 1 76 40 9 9 0 0 1 66 26 8 8 0 0 1 50 16Z', fill: '#d8b277' }, parent); shape('path', { d: 'M50 24A28 28 0 1 0 78 54', fill: 'none', stroke: '#c49a52', 'stroke-width': 3, opacity: .6 }, parent); for (const [x, y, r] of [[36, 44, 4], [52, 60, 3.4], [40, 66, 3], [62, 46, 3.4], [30, 58, 2.6], [56, 74, 2.8]]) shape('ellipse', { cx: x, cy: y, rx: r, ry: r * .55, fill: '#f1dfb4', transform: `rotate(${x * 7} ${x} ${y})` }, parent); },
  gingerbread: parent => { shape('path', { d: 'M50 12C62 12 66 22 62 30 74 30 86 34 86 42 86 48 74 48 66 46L72 80C72 88 62 90 58 84L50 70 42 84C38 90 28 88 28 80L34 46C26 48 14 48 14 42 14 34 26 30 38 30 34 22 38 12 50 12Z', fill: '#b97a4a' }, parent); for (const [x, y] of [[44, 22], [56, 22]]) shape('circle', { cx: x, cy: y, r: 3, fill: '#fbf3df' }, parent); for (const y of [44, 56]) shape('circle', { cx: 50, cy: y, r: 4, fill: '#a84a42' }, parent); },
};

// A North Pole postage stamp, 120 × 144: perforated edges, a red and a green frame, holly, a postmark over one corner and
// snowflakes; the words go over it (`task` below).
const STAMP = { paper: { scale: .3, grain: .35, shadow: .25 }, eager: true };
function postage(parent) {
  shape('path', { d: perforated(6, 6, 114, 138), fill: '#fffaf0' }, parent);
  shape('rect', { x: 15, y: 15, width: 90, height: 114, rx: 3, fill: '#fbf1dc', stroke: '#b5443c', 'stroke-width': 3 }, parent);
  shape('rect', { x: 20, y: 20, width: 80, height: 104, rx: 2, fill: 'none', stroke: '#3f6653', 'stroke-width': 1.2 }, parent);
  // A small sprig of holly in the top left corner (clear of the words).
  shape('path', { d: 'M18 26C22 19 30 19 33 25C28 24 27 30 22 27C21 32 16 31 18 26Z', fill: '#3f6653' }, parent);
  shape('path', { d: 'M37 22C34 15 26 15 24 20C28 19 29 25 33 22C35 27 39 26 37 22Z', fill: '#4f7d68' }, parent);
  for (const [x, y] of [[29, 25], [26, 28], [32, 28]]) shape('circle', { cx: x, cy: y, r: 2.3, fill: '#c63a33' }, parent);
  // A ribbon of tiny stars along the foot, and a snowflake in each lower corner.
  for (const [x, y] of [[27, 118], [93, 118]]) for (let a = 0; a < 3; a++) { const c = Math.cos(a * Math.PI / 3) * 4.5, n = Math.sin(a * Math.PI / 3) * 4.5; shape('path', { d: `M${x - c} ${y - n}L${x + c} ${y + n}`, stroke: '#9fc3d8', 'stroke-width': 1.5, 'stroke-linecap': 'round' }, parent); }
}
// Today's postmark, inked over the stamp a moment after it lands, 120 × 80: two rings round a star, and the wavy lines.
function postmark(ink) {
  for (const [r, width] of [[30, 3.2], [22, 1.6]]) shape('circle', { cx: 80, cy: 40, r, fill: 'none', stroke: '#b5443c', 'stroke-width': width }, ink);
  const points = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 4 : 9.5, a = -Math.PI / 2 + i * Math.PI / 5; return `${(80 + Math.cos(a) * r).toFixed(1)} ${(40 + Math.sin(a) * r).toFixed(1)}`; });
  shape('path', { d: `M${points.join('L')}Z`, fill: '#b5443c' }, ink);
  for (const y of [28, 40, 52]) shape('path', { d: `M2 ${y}q6 -5 12 0t12 0t12 0t10 0`, fill: 'none', stroke: '#b5443c', 'stroke-width': 2.2, 'stroke-linecap': 'round' }, ink);
}

export function mountPlay(stage, cabin, { onFound = () => {}, announce = () => {}, onSanta = () => {}, talk, onSave = () => {}, forget } = {}) {
  // The caption sits on the stage itself, above every card (a card never hides it; `place` moves it clear of one).
  const layer = element('div', 'cabin-play', stage), caption = element('p', 'cabin-caption', stage);
  caption.setAttribute('aria-hidden', 'true'); caption.hidden = true;
  const timers = new Set(), later = (ms, run) => { const id = setTimeout(() => { timers.delete(id); run(); }, ms); timers.add(id); };
  // What lasts between visits (the snowman's outfit, the reindeer's meals today, the barn's hoist), and the yard's small sounds.
  let storage = null; try { storage = localStorage; } catch { /* this visit only */ }
  // Every save also lets the clue book see whether the goal has moved on (it says so, `notebook.check`), starts the quiet
  // minute (`quiet`, below) over, and notes when the story has got further (`milestone`): the clue book then says what
  // comes next (`owed`, below).
  let notebook = null, quiet = Date.now(), reached = '', owed = false, owedAt = 0;
  const progress = readProgress(storage, known), save = () => {
    quiet = Date.now(); writeProgress(progress, storage); notebook?.check(); onSave();
    const now = milestone(progress); if (now !== reached) { reached = now; owed = true; owedAt = Date.now(); }
  }, sound = createSound();
  reached = milestone(progress);
  let cleanup = () => {};
  // The clue book in the corner: games write what they show into it (`clue`).
  notebook = mountNotebook(stage, { progress, save, sound, watch: kind => replay(kind), go: id => go(id), canGo: id => Boolean(route(id)), forget }); const clue = id => notebook.add(id);
  // The pocket in the other corner: what has been picked up, to be used where it fits (cabin-bag.js).
  const bag = mountBag(stage, { progress, save, sound, say: text => say(text) });
  // A substitute's welcome ornament, found: kept and written down (false if it was found before).
  // The fifth found: the tree is trimmed then and there, once the card it was found in is put away (`treeOwed`, `calls`).
  let treeOwed = false;
  const gift = mark => { if (progress.ornaments.includes(mark)) return false; progress.ornaments.push(mark); save(); clue(`gift-${mark}`); if (GIFTS.every(each => progress.ornaments.includes(each)) && !progress.tree) treeOwed = true; return true; };
  // One line at a time (docs/SANTA-POLISH-1212.md 11): up for as long as it takes to read it (2 s and .18 s a character,
  // 3.5 to 8 s), then it lifts away. While it is up the clue book's note stays in (it comes after, `calls` below).
  // A line that comes by itself while another is still being read waits its turn: each stays at least long enough to read
  // once (`minFor`), unless the visitor has done something since it came, when the new line answers them at once.
  let sayTimer = 0, sayGone = 0, saidAt = 0, waiting = '', shownAt = 0, actedAt = 0, nextLine = 0, lines = [];
  const readFor = text => Math.min(8000, Math.max(3500, 2000 + [...text].length * 180));
  const minFor = text => Math.min(4500, Math.max(2000, 1200 + [...text].length * 90));
  const acted = () => { actedAt = Date.now(); };
  stage.addEventListener('pointerdown', acted, true); document.addEventListener('keydown', acted, true);
  const up = () => !caption.hidden && !caption.classList.contains('is-leaving');
  function say(text) {
    if (!text) { lines = []; clearTimeout(nextLine); nextLine = 0; waiting = ''; hush(); return; }
    const now = Date.now(), current = up() ? caption.textContent : '';
    if (current === text) return;
    if (current && actedAt < shownAt && now < shownAt + minFor(current)) {
      lines = [...lines.filter(line => line !== text), text].slice(-3);
      if (!nextLine) nextLine = setTimeout(nextOne, shownAt + minFor(current) - now);
      return;
    }
    lines = []; clearTimeout(nextLine); nextLine = 0; show(text);
  }
  function nextOne() { nextLine = 0; const text = lines.shift(); if (!text) return; show(text); if (lines.length) nextLine = setTimeout(nextOne, minFor(text)); }
  function hush() {
    clearTimeout(sayTimer); clearTimeout(sayGone);
    if (!up()) return;
    caption.classList.add('is-leaving'); saidAt = Date.now();
    sayGone = setTimeout(() => { caption.hidden = true; caption.classList.remove('is-leaving'); saidAt = Date.now(); notebook?.relay(); }, 260);
  }
  function show(text) {
    clearTimeout(sayTimer); clearTimeout(sayGone); waiting = '';
    const fresh = !up();
    caption.classList.remove('is-leaving'); caption.textContent = text; caption.hidden = false; saidAt = shownAt = Date.now();
    // A card filling the screen (no room above or below it): the line waits until the card is put away; the card says
    // what happened in it itself. Only the latest such line is kept.
    if (!place()) { caption.hidden = true; waiting = text; return; }
    notebook?.relay(); // (the clue book's note stays out, hung below the caption where it now is)
    if (fresh) { caption.classList.remove('is-in'); void caption.offsetWidth; caption.classList.add('is-in'); }
    announce(text);
    sayTimer = setTimeout(hush, readFor(text));
  }
  // The cards up at the moment (not one on its way out), and the caption moved clear of the corner buttons and of them:
  // above the card if there is room there, else below it. False when there is no room at all. The caption is measured
  // where it is laid out, not where its little drop-in animation has it (that made it flicker in and out at an edge), and
  // only a real overlap counts.
  const cards = () => [...stage.querySelectorAll('article:not(.is-leaving), dialog[open], .gearbox:not(.is-leaving)')].filter(node => node.getClientRects().length);
  // (a card or button still sliding in is measured where its animation will leave it: its animations are run to their end
  // for the moment of measuring and put back, all before anything is drawn)
  const settledRect = node => { const runs = node.getAnimations?.() ?? [], was = runs.map(run => run.currentTime); runs.forEach(run => { const end = run.effect?.getComputedTiming().endTime; if (Number.isFinite(end)) run.currentTime = end; }); const rect = node.getBoundingClientRect(); runs.forEach((run, i) => { run.currentTime = was[i]; }); return rect; };
  // (a corner button is kept clear outright: touching, or nearer than 4 px, moves the caption below it)
  const near = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > -4;
  const meets = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 6 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 6;
  const room = stage.closest('.cabin') ?? stage;
  const spot = box => { const { left, right } = caption.getBoundingClientRect(), top = box.top + caption.offsetTop; return { left, right, top, bottom: top + caption.offsetHeight, height: caption.offsetHeight }; };
  function place() {
    if (caption.hidden) return true;
    caption.style.top = '';
    const box = stage.getBoundingClientRect(); let own = spot(box);
    const corners = [...room.querySelectorAll('.cabin-back, .notebook-button, .chat-fold')].filter(node => !node.hidden && node.getClientRects().length).map(settledRect).filter(rect => near(rect, own));
    if (corners.length) { caption.style.top = `${Math.max(...corners.map(rect => rect.bottom)) - box.top + 8}px`; own = spot(box); }
    const hit = cards().map(settledRect).find(rect => meets(rect, own));
    if (!hit) return true;
    if (hit.top - box.top - own.height - 10 >= 8) { caption.style.top = `${hit.top - box.top - own.height - 10}px`; return true; }
    if (hit.bottom - box.top + 10 <= box.height - own.height - 8) { caption.style.top = `${hit.bottom - box.top + 10}px`; return true; }
    return false;
  }
  // Whether a waiting line would fit now (tried unseen), and the one up moved again: whenever cards come and go.
  function fits(text) {
    const before = caption.textContent; caption.style.visibility = 'hidden'; caption.textContent = text; caption.hidden = false;
    const ok = place(); caption.hidden = true; caption.style.visibility = ''; caption.textContent = before; return ok;
  }
  const replace = () => {
    if (waiting) { if (fits(waiting)) show(waiting); return; }
    if (up() && !place()) { waiting = caption.textContent; clearTimeout(sayTimer); caption.hidden = true; }
    notebook?.relay();
  };
  // A card put away goes with a little fold (shrinks a touch and fades) instead of vanishing: a copy of it, which nothing
  // can be clicked in, stands where it was for a moment. A card swapped for the same kind of card (redrawn) needs none.
  const scrolled = new WeakMap(), motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
  layer.addEventListener('scroll', event => { scrolled.set(event.target, event.target.scrollTop); }, true);
  const folding = node => node.nodeType === 1 && node.matches('article:not(.notebook-card), .gearbox') && !node.classList.contains('is-leaving');
  // Wherever a card's words scroll (a page of the little room, the gearbox, the wardrobe's shelf, Santa's talk): the edge
  // with more beyond it fades, top and bottom, so a line there reads as going on rather than cut off (`has-less`, `has-more`).
  const SCROLLERS = '.secret-body, .gearbox-body, .wardrobe-items, .chat-log';
  const edges = node => { node.classList.toggle('has-less', node.scrollTop > 6); node.classList.toggle('has-more', node.scrollHeight - node.clientHeight - node.scrollTop > 6); };
  stage.addEventListener('scroll', event => { if (event.target.matches?.(SCROLLERS)) edges(event.target); }, true);
  const allEdges = () => stage.querySelectorAll(SCROLLERS).forEach(edges);
  const watchCards = new MutationObserver(records => {
    for (const { target, removedNodes, addedNodes, nextSibling } of records) {
      for (const node of removedNodes) {
        if (!folding(node) || !motion.matches || !target.isConnected || [...addedNodes].some(added => added.nodeType === 1 && added.className === node.className)) continue;
        const ghost = node.cloneNode(true); ghost.classList.add('is-leaving'); ghost.inert = true; ghost.setAttribute('aria-hidden', 'true'); ghost.removeAttribute('aria-label');
        target.insertBefore(ghost, nextSibling?.parentNode === target ? nextSibling : null);
        for (const [from, to] of [[node, ghost], ...[...node.querySelectorAll('*')].map((each, i) => [each, ghost.querySelectorAll('*')[i]])]) if (scrolled.get(from)) to.scrollTop = scrolled.get(from);
        setTimeout(() => ghost.remove(), 240);
      }
    }
    if (carded() && notebook?.tuck()) owed = true;
    measure(); requestAnimationFrame(() => { replace(); notebook?.relay(); allEdges(); });
  });
  watchCards.observe(layer, { childList: true }); watchCards.observe(stage, { childList: true, attributes: true, attributeFilter: ['data-view'] });
  // A card growing or shrinking (its game going on inside it, or shown again): the caption checked again.
  const sized = new ResizeObserver(() => requestAnimationFrame(replace)), sizing = new WeakSet();
  const measure = () => { for (const node of cards()) if (!sizing.has(node)) { sizing.add(node); sized.observe(node); } };
  // Santa's talk unfolding: the note goes in at once (not at the next tick), and the caption moves clear of it.
  const chatPanel = stage.querySelector('.cabin-chat');
  if (chatPanel) watchCards.observe(chatPanel, { attributes: true, attributeFilter: ['class'] });
  // The way back coming up in a corner (a close-up entered): the caption moves clear of it at once.
  const backButton = room.querySelector('.cabin-back');
  if (backButton) watchCards.observe(backButton, { attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
  const point = event => { const rect = stage.getBoundingClientRect(); return { x: event.clientX - rect.left, y: event.clientY - rect.top }; };
  const local = rect => { const box = stage.getBoundingClientRect(); return { left: rect.left - box.left, top: rect.top - box.top, width: rect.width, height: rect.height }; };
  // The yard's corners finished so far (a star each on the name sign): restored from santa.js, and added to as they are.
  const corners = new Set(), found = id => { corners.add(id); onFound(id); };
  // The mailbox: open or shut, and whether it has been opened at all (its flag stays down from then on).
  const mail = { open: false, seen: false };
  // The sleigh tapped in the yard (`loadSleigh`): its rack opens as soon as the reindeer's corner is reached.
  let loadNext = false;
  function prop(kind, parent, label) {
    const button = element('button', `play-item play-${kind}`, parent); button.type = 'button'; button.setAttribute('aria-label', label);
    paperLayer(button, '0 0 100 100', '', ART[kind], PAPER); return button;
  }
  // Drag a prop by pointer; Enter or a plain click uses it on the target at once. `use` returns true when it was used up.
  function draggable(button, { use, follow = () => {} }) {
    let drag = null;
    button.addEventListener('pointerdown', event => {
      event.preventDefault(); button.setPointerCapture(event.pointerId);
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false }; button.classList.add('is-dragging');
    });
    button.addEventListener('pointermove', event => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      if (Math.hypot(dx, dy) > 5) drag.moved = true;
      button.style.translate = `${dx}px ${dy}px`; follow(drag.at = point(event));
    });
    const drop = event => {
      if (!drag || event.pointerId !== drag.id) return;
      const { moved, at: last } = drag; drag = null; button.classList.remove('is-dragging'); follow(null);
      const used = moved && event.type !== 'pointercancel' ? use(event.type === 'lostpointercapture' ? last : point(event)) : false;
      button.style.translate = '';
      if (used) button.remove();
    };
    // A release swallowed before it reaches the page (some browser extensions do that) still ends the drag (lostpointercapture).
    button.addEventListener('pointerup', drop); button.addEventListener('pointercancel', drop); button.addEventListener('lostpointercapture', drop);
    button.addEventListener('click', event => { if (event.detail === 0 && use(null)) button.remove(); });
  }
  function burst(rect, kind, count = 3) {
    if (!rect) return;
    for (let i = 0; i < count; i++) {
      const mark = element('span', 'play-burst', layer); mark.setAttribute('aria-hidden', 'true'); paperLayer(mark, '0 0 100 100', '', ART[kind], PAPER);
      mark.style.left = `${rect.left + rect.width * (.3 + Math.random() * .4)}px`; mark.style.top = `${rect.top + rect.height * .2}px`;
      mark.style.animationDelay = `${i * .15}s`; later(1800, () => mark.remove());
    }
  }
  // A handful of paper confetti thrown up from a rectangle on the stage.
  function confetti(rect, count = 14) {
    if (!rect || still()) return;
    for (let i = 0; i < count; i++) {
      const bit = element('span', 'play-confetti', layer); bit.setAttribute('aria-hidden', 'true');
      bit.style.left = `${rect.left + rect.width * (.25 + Math.random() * .5)}px`; bit.style.top = `${rect.top + rect.height * .35}px`;
      bit.style.background = ['#a84a42', '#e0b04f', '#4f7d68', '#7cb8ec', '#fbf3df'][i % 5];
      bit.style.setProperty('--dx', `${(Math.random() - .5) * 220}px`); bit.style.setProperty('--dy', `${-60 - Math.random() * 120}px`); bit.style.setProperty('--spin', `${(Math.random() - .5) * 720}deg`);
      later(1700, () => bit.remove());
    }
  }

  const games = {
    // The mailbox: Santa's letter for the visitor, and a little parcel for Santa himself, tied with string: a note from
    // whoever looked after the reindeer last, and a pouch of his favourite lichen (to the pocket, cabin-bag.js). Tapping the
    // box opens it (its raised flag drops for good) and tapping it again shuts it; the two stay inside, to be read again.
    mailbox() {
      // The two lie in the open mailbox, kept on it (and the box's own button over it) while the camera settles or the stage changes size.
      const shown = [], watch = new ResizeObserver(() => lay()), lid = element('button', 'play-target', layer);
      lid.type = 'button';
      function lay() {
        const rect = cabin.rect('mailbox'), spot = cabin.sheetRect('mailbox', [.12, .12, .88, .6]) ?? rect, size = Math.min(spot.height * .9, spot.width * .48, 110);
        if (rect) Object.assign(lid.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
        for (const [thing, x] of shown) Object.assign(thing.style, { left: `${spot.left + spot.width * x - size / 2}px`, top: `${spot.top + spot.height / 2 - size / 2}px`, width: `${size}px`, height: `${size}px` });
      }
      function shut(open) {
        if (open) mail.seen = true;
        mail.open = open; cabin.restyle('mailbox', open ? { open: true } : mail.seen ? { read: true } : {}); cabin.mailFlag(!mail.seen);
        lid.setAttribute('aria-label', open ? '關上郵筒' : '打開郵筒'); lid.setAttribute('aria-expanded', String(open));
        if (open && !shown.length) for (const [kind, label, x, read] of [['envelope', '聖誕老人的信', .27, letter], ['parcel', '寄給聖誕老人的小包裹', .73, parcel]]) {
          const thing = prop(kind, layer, label); thing.classList.add('mail-thing'); thing.addEventListener('click', read); shown.push([thing, x]);
        }
        for (const [thing] of shown) thing.hidden = !open;
        lay(); later(600, lay); later(1300, lay);
      }
      function letter() {
        sound.play('open');
        const card = element('article', 'cabin-letter', layer); card.setAttribute('aria-label', '聖誕老人的信');
        const body = element('p', 'cabin-letter-body', card);
        body.textContent = '親愛的朋友：\n昨晚送了一整夜的禮物，現在終於能坐下來烤火了，謝謝你來看我！\n院子裡還藏著幾個小秘密：麋鹿肚子餓了、雪人還沒打扮好、馴鹿小屋的乾草也還沒人收。\n—— 聖誕老人';
        const done = element('button', 'cabin-letter-close', card); done.type = 'button'; done.textContent = '收好信 ✓';
        done.addEventListener('click', () => { card.remove(); sound.play('remove'); say(bag.ever('lichen') ? '信收好了。到院子別處逛逛吧！' : '信收好了。郵筒裡還有一個用麻繩綁著的小包裹。'); found('mailbox'); });
        done.focus({ preventScroll: true });
      }
      function parcel() {
        sound.play('open'); clue('care-note');
        const card = element('article', 'cabin-letter parcel-card', layer); card.setAttribute('aria-label', '寄給聖誕老人的小包裹');
        banner(card, TITLES.parcel);
        element('p', 'parcel-note', card).textContent = '別忘了餵麋鹿。上次輪到你時，牠可是等了好久！';
        if (!bag.ever('lichen')) {
          const pouch = element('button', 'parcel-pouch', card); pouch.type = 'button'; pouch.setAttribute('aria-label', '一小包地衣，寫著「給麋鹿的點心」');
          paperLayer(pouch, '0 0 100 100', '', ITEM_ART.lichen, PAPER); element('span', 'parcel-label', pouch).textContent = '給麋鹿的點心';
          pouch.addEventListener('click', () => { const from = local(pouch.getBoundingClientRect()); pouch.remove(); bag.give('lichen', from); done.focus({ preventScroll: true }); });
        }
        const done = element('button', 'cabin-letter-close', card); done.type = 'button'; done.textContent = '收好便條 ✓';
        done.addEventListener('click', () => { card.remove(); sound.play('remove'); say(bag.ever('lichen') ? '便條放回包裹裡了。' : '包裹裡還留著那包「給麋鹿的點心」。'); });
        (card.querySelector('.parcel-pouch') ?? done).focus({ preventScroll: true });
      }
      lid.addEventListener('click', () => {
        const open = !mail.open; sound.play(open ? 'open' : 'creak'); shut(open);
        if (open) say(bag.ever('lichen') || progress.clues.includes('care-note') ? '郵筒裡還放著聖誕老人的信，和寄給他的小包裹。' : '郵筒裡有一封信，和一個用麻繩綁著的小包裹。');
        else say('');
      });
      watch.observe(stage);
      // Coming back to a box already opened opens it straight away (that is what the visit was for); a new one waits to be opened.
      if (mail.seen || corners.has('mailbox') || bag.ever('lichen') || progress.clues.includes('care-note')) { shut(true); say('郵筒裡還放著聖誕老人的信，和寄給他的小包裹。'); }
      else { shut(false); say('郵筒的旗子豎起來了，裡面有東西！點一下郵筒打開它。'); }
      lid.focus({ preventScroll: true });
      return () => watch.disconnect();
    },
    // By the reindeer: his feeding (and the job of feeding him by the barn's table), and the sleigh to load.
    reindeer: () => {
      const openNow = loadNext; loadNext = false;
      const feeding = feedGame({ layer, stage, cabin, say, later, sound, progress, save, bag, onFound: found, burst, art: ART, paper: PAPER, wants: () => pending(progress.volunteer, 'lichen'), onTask: () => task('lichen'), clue });
      const loading = sleighGame({ layer, stage, cabin, say, sound, later, progress, openNow, onLoaded: () => task('hay') });
      return () => { feeding(); loading(); };
    },
    snowman: () => snowmanGame({ layer, stage, cabin, say, later, sound, progress, save, bag, onFound: found, confetti, clue, gift }),
    stable: () => pulleyGame({ layer, stage, cabin, say, later, sound, progress, save, bag, onFound: found, fed: () => progress.volunteer.tasks.includes('lichen'), clue }),
    // The broken big wheel, mended up close (a sheet laid over the yard: it is too far off to walk up to).
    wheel: () => wheelGame({ layer, stage, cabin, say, later, sound, bag, again: !pending(progress.volunteer, 'wheel'), round: progress.wheelRounds, progress, save, clue, gift, onMended: () => { progress.wheelRounds += 1; save(); task('wheel'); cabin.wheelBroken(false); }, onClose: leave }),
    // In the room: the hearth to tend, the desk's letters, the music box and the snow globe, and the bookcase to look over.
    // Each tells the room when it has been used (`onUse`): Santa goes out once enough has been done there.
    hearth: () => hearthGame({ layer, stage, cabin, say, later, sound, bag, onUse: () => use('hearth'), progress, save, clue }),
    desk: () => deskGame({ layer, stage, cabin, say, later, sound, progress, save, bag, onUse: () => use('desk'), onTask: () => task('letters'), clue }),
    musicbox: () => musicboxGame({ layer, stage, cabin, say, later, sound, bag, onUse: () => use('musicbox'), knows, clue, gift, progress, save }),
    globe: () => globeGame({ layer, stage, cabin, say, later, sound, bag, onUse: () => use('globe'), knows, knownLine: () => progress.finale.twist ? GLOBE : null, clue, seen: () => progress.clues.includes('globe-base') }),
    secret: () => { const open = first; first = null; return secretGame({ layer, stage, cabin, say, later, sound, progress, save, bag, onKnow: () => { onSanta('known'); knownAt = Date.now(); }, onShut: () => swing(false), join, quit, onInvite: invite, onTwist: twist, onWish: grant, onStay: stay, onReplay: replay, onLetters: () => task('letters'), clue, gift, first: open }); },
    shelf: () => booksGame({ layer, stage, cabin, say, later, sound, progress, save, onOpen: () => onSanta('opened'), toggle: open => swing(open), restart: () => start('shelf') }),
  };

  // The solved bookcase is a door you work by hand (from up close, cabin-books.js): pushed shut it is a wall of books
  // again; pushed again, or spelled again, it swings open.
  function swing(open = progress.story.shut) {
    const story = progress.story; if (!story.opened) return;
    story.shut = !open; save(); cabin.openBookcase(open); sound.play('creak');
    say(open ? '書櫃又慢慢轉開了，後面的小房間還在。' : '書櫃慢慢轉回原位，又是一整面普通的書牆。');
    later(3600, () => { if (!layer.dataset.game) say(''); });
  }
  // Volunteering (the rules are in cabin-story.js). Signed up, the big wheel stands still until it is mended; each job done
  // the first time is stamped in the register, with a postmark that pops up over the scene.
  function join(mark) { progress.volunteer.mark = mark; save(); cabin.wheelBroken(pending(progress.volunteer, 'wheel')); }
  function quit() { progress.volunteer.mark = ''; save(); cabin.wheelBroken(false); }
  function task(id) {
    if (!record(progress.volunteer, id)) return;
    save(); notebook.tick(id); later(1500, () => {
      const count = points(progress.volunteer);
      sound.play('thud'); announce(DONE(JOBS[id][0], count, TASKS.length)); // (the stamp says it on screen)
      // A postage stamp lands in the middle of the screen, over whatever is there (the job is done), big enough to read:
      // 「收尾工作」, the job's name, 完成！ and a gold star for each job done, the new one popping in; today's postmark is
      // pressed onto its corner. A moment later it flies into the clue book, which hops (docs/SANTA-POLISH-1212.md 11).
      const stamp = element('div', 'volunteer-stamp', layer); stamp.setAttribute('aria-hidden', 'true'); paperLayer(stamp, '0 0 120 144', '', postage, STAMP);
      inked(element('span', 'stamp-postmark', stamp), '0 0 120 80', postmark);
      const words = element('div', 'stamp-words', stamp);
      element('span', 'stamp-kicker', words).textContent = '收尾工作'; element('span', 'stamp-job', words).textContent = JOBS[id][0]; element('span', 'stamp-done', words).textContent = '完成！';
      const stars = element('span', 'stamp-stars', words);
      for (let i = 0; i < TASKS.length; i++) element('span', i < count - 1 ? 'is-on' : i === count - 1 ? 'is-on is-new' : '', stars).textContent = '★';
      const book = stage.querySelector('.notebook-button')?.getBoundingClientRect(), here = stamp.getBoundingClientRect();
      if (book) { stamp.style.setProperty('--fly-x', `${book.left + book.width / 2 - (here.left + here.width / 2)}px`); stamp.style.setProperty('--fly-y', `${book.top + book.height / 2 - (here.top + here.height / 2)}px`); }
      later(520, () => sound.play('snap')); later(950, () => sound.play('pick'));
      // (plain timers: the stamp goes even if you move on meanwhile)
      setTimeout(() => stamp.classList.add('is-going'), 2600); setTimeout(() => { stamp.remove(); notebook.tick(id); }, 3300);
      // Two stamps: the register's red cord works loose and its blank slip drops into the pocket (the way to the truer
      // telling, docs/SANTA-POLISH-1212.md 7-2). All four: the last choice, in the room (from the yard his portrait calls,
      // and going in he asks).
      // (not one of the game's own timers: those are cleared as soon as you move on, and the slip must still drop)
      if (count === 2 && finale.slip === 'none') setTimeout(dropSlip, 2600);
      if (count === TASKS.length && canChoose(progress.volunteer, finale)) { if (cabin.where === 'yard') { calling = TALK.four; talk?.call(true); } else later(4200, () => { if (cabin.view === 'inside') choose(true); else cabin.setView('inside'); }); }
    });
  }
  function dropSlip() {
    if (finale.slip !== 'none') return;
    finale.slip = 'taken'; save(); clue('blank-slip'); sound.play('pick');
    const box = stage.getBoundingClientRect(); bag.give('slip', { left: box.width / 2 - 40, top: box.height * .3, width: 80, height: 50 });
    say(CORD_FALL); setTimeout(() => { if (caption.textContent === CORD_FALL) say(''); }, 5200);
  }
  // The end (the rules are in cabin-story.js). The second twist is told once; a wish is granted in a little scene of its
  // own; staying on is signed on the shift log. Each ending counts the moment it is reached, and is told in its paper
  // theatre (cabin-ending.js), told true (with Holly's letter, `finale.truth`) once what she knew is understood; after it,
  // a postcard to keep (cabin-postcard.js). An ending seen can be watched again from the register (`replay`: nothing is
  // reached, no postcard).
  const finale = progress.finale;
  function invite() { if (!finale.invited) { finale.invited = true; save(); } }
  let heardHolly = false;
  function twist() {
    if (finale.twist) return;
    finale.twist = true; heardHolly = true;
    // understood only after the last choice: the truer telling is there to watch, from the register's gold star
    const late = decided(finale) && !finale.truth; if (late) finale.truth = true; save();
    later(500, () => { sound.play('jingle'); say(TWIST); }); if (late) later(5200, () => say(TRUTH.late));
  }
  const reach = kind => { if (!finale.endings.includes(kind)) { finale.endings.push(kind); save(); } };
  const tell = kind => { reach(kind); if (kind !== 'A' && trueMiracle(finale) && !finale.truth) { finale.truth = true; save(); } };
  let theatre = null, card = null;
  // Reached for real, A and B take the visitor home: its postcard has no way back into the village (only home), and the
  // theatre's button says the postcard is taken. Watched again, or as Santa's "what if" (`whatIf`), it is back to the village.
  function ending(kind, { replay = false, truth = !replay && kind !== 'A' && finale.twist, only = false, whatIf = false } = {}) {
    if (!replay) tell(kind);
    theatre?.close(); card?.close(); talk?.hide(); calling = null; talk?.call(false);
    const mark = progress.volunteer.mark, leaving = !replay && !whatIf && kind !== 'C';
    // (gone home: next time the page opens, the village and Santa welcome the visitor back, `welcomeBack`)
    if (leaving) { finale.away = kind; save(); }
    theatre = endingTheatre({ host: layer, ending: kind, truth, only, leaving, mark, both: Boolean(finale.wish && finale.stayed), wish: finale.wish, sound, onClose: () => { theatre = null; if (!replay) card = postcard({ host: layer, kind, truth, mark, leaving, hidden: !finale.truth, sound, onClose: () => { card = null; } }); } });
  }
  // Watched from the register or the clue book: any of the three once one has been reached, the truth once it was.
  // Watched counts as seen (one choice reaches only one of B and C, and A only before choosing: docs/SANTA-POLISH-1212.md 7-1).
  function replay(kind) {
    if (!canWatch(finale, kind)) return;
    if (kind !== 'truth') reach(kind);
    // (the truth watched again is the truth alone: its night and Holly's letter, not the ending it came after)
    if (kind === 'truth') ending(finale.stayed ? 'C' : 'B', { replay: true, truth: true, only: true }); else ending(kind, { replay: true });
  }
  function grant(id) {
    if (!canWish(progress.volunteer, finale)) return;
    finale.wish = id; tell('B'); talk?.hide();
    wishScene({ layer, wish: id, mark: progress.volunteer.mark, sound, later, onDone: () => ending('B') });
  }
  function stay() {
    if (!canStay(progress.volunteer, finale)) return;
    finale.stayed = true; tell('C'); cabin.repaint('secret-tags', { mine: true }); cabin.repaint('secret-hats', { mine: true });
    later(400, () => ending('C'));
  }
  // The world signpost in the yard: what it says; once the secret is told, a card on it says going home is asked of Santa
  // (docs/SANTA-POLISH-1212.md 7-1: every decision is his to ask).
  function signpost(note) {
    if (layer.dataset.game || card) return;
    if (!finale.invited) { say(note); later(4200, () => say('')); return; }
    sound.play('open');
    const sheet = card = { close: () => node.remove() }, node = element('article', 'cabin-letter signpost-card', layer); node.setAttribute('aria-label', SIGNPOST.title);
    banner(node, TITLES.signpost);
    element('p', 'piece-words', node).textContent = decided(finale) ? note : SIGNPOST.ask;
    const close = () => { node.remove(); if (card === sheet) card = null; sound.play('remove'); };
    const done = element('button', 'cabin-letter-close', node); done.type = 'button'; done.textContent = SIGNPOST.close;
    done.addEventListener('click', close);
    // It opens under the finger that tapped the signpost: the click a touch sends after it must not press what is now there.
    node.inert = true; setTimeout(() => { node.inert = false; if (node.isConnected) done.focus({ preventScroll: true }); }, 400);
  }
  // The last choice, on a paper card of its own (`auto`: all four jobs done, Santa asks it once by himself): a wish to take
  // home, or staying on (next season's night shift signed), one or the other; or looking round a while longer. Chosen and
  // confirmed once, the ending is told there and then: nowhere else offers it. Not yet knowing what Holly knew, he first
  // says she once stood here too, and you may go and find out before choosing (docs/SANTA-POLISH-1212.md 7-2).
  function choose(auto = false) {
    if (layer.dataset.game || card || !canChoose(progress.volunteer, finale)) return;
    if (auto) { if (finale.asked) return; finale.asked = true; save(); }
    talk?.hide(); sound.play('open');
    const sheet = card = { close: () => story.close() };
    const story = storyCard(layer, { title: TITLES.choice, label: CHOICE.title, className: 'choice-card', onClose: () => { if (card === sheet) card = null; } });
    const close = () => { story.close(); sound.play('remove'); };
    const done = then => { story.node.remove(); if (card === sheet) card = null; sound.play('thud'); then(); };
    // Asked once more before it ends the visit; "not yet" goes back to the choices.
    const sure = (words, yes, no, then) => { sound.play('pick'); story.set({ line: words, more: [{ text: yes, tone: 'red', onPick: () => done(then) }, { text: no, onPick: () => { sound.play('remove'); options(); } }] }); };
    function wishes() {
      sound.play('pick'); story.retitle(TITLES.wish);
      story.set({ line: CHOICE.pick, options: WISHES.map(wish => ({ text: wish.name, icon: wish.id, onPick: () => sure(WISH.sure(wish.name), WISH.yes, WISH.no, () => grant(wish.id)) })), more: [{ text: CHOICE.back, onPick: options }] });
    }
    function options() {
      story.retitle(TITLES.choice);
      story.set({
        line: CHOICE.four, aside: finale.twist ? null : { text: CHOICE.holly, photo: true },
        options: [
          { text: CHOICE.wish, sub: CHOICE.wishSub, icon: 'wish', onPick: wishes },
          { text: CHOICE.stay, sub: CHOICE.staySub, icon: 'stay', onPick: () => { story.retitle(TITLES.stay); sure(STAY.sure, STAY.yes, STAY.no, stay); } },
        ],
        more: [...(finale.twist ? [] : [{ text: CHOICE.learn, tone: 'holly', onPick: () => { close(); say(CHOICE.learnLine); later(1800, () => go(sideGoal(progress) ?? 'cord')); } }]), { text: CHOICE.later, onPick: close }],
      });
    }
    options();
  }
  // Once the secret is told, Santa asks whether you will help (the first of the story's two decisions), on a story card:
  // helping brings the register, open at its blank row; going home is asked once more; "not yet" leaves it with him.
  function helpCard() {
    if (card) return;
    sound.play('open');
    const sheet = card = { close: () => ask.close() };
    const ask = storyCard(layer, { title: TITLES.help, className: 'help-card', onClose: () => { if (card === sheet) card = null; } });
    const leave = () => { ask.node.remove(); if (card === sheet) card = null; };
    ask.set({
      line: RETURN.ask,
      options: [
        { text: RETURN.join[0], sub: RETURN.joinSub, icon: 'help', onPick: () => { leave(); sound.play('pick'); say(RETURN.join[1]); later(1800, () => { first = 'register'; if (progress.story.shut) swing(true); cabin.setView('secret'); }); } },
        { text: RETURN.home[0], sub: RETURN.homeSub, icon: 'home', onPick: () => { leave(); homeward(); } },
      ],
      more: [{ text: RETURN.wait[0], onPick: () => { ask.close(); sound.play('remove'); say(RETURN.wait[1]); later(5200, () => say('')); } }],
    });
  }
  // Going home from Santa's talk (ending A), confirmed once, as at the signpost.
  function homeward() {
    if (layer.dataset.game || card || !canGoHome(progress)) return;
    talk?.hide(); sound.play('open');
    const sheet = card = { close: () => home.close() };
    const home = storyCard(layer, { title: TITLES.home, label: HOME.title, className: 'signpost-card', onClose: () => { if (card === sheet) card = null; } });
    home.set({ line: SIGNPOST.sure, more: [{ text: SIGNPOST.yes, tone: 'red', onPick: () => { home.node.remove(); card = null; ending('A'); } }, { text: SIGNPOST.no, onPick: () => { home.close(); sound.play('remove'); } }] });
  }
  // All five ornaments found: back in the room, the room dims a little and they are hung on the tree one by one, in a
  // little show of their own (cabin-ornaments.js), and at its top comes a red one with your initial; a tick as each
  // catches, a jingle for yours. What it says about the red one waits until it is there.
  function trimmed() {
    if (progress.tree) return;
    progress.tree = true; save(); say(''); sound.play('cheer'); cabin.restyle('tree', { trimmed: true });
    const dusk = element('div', 'tree-dusk', layer), card = element('article', 'cabin-letter tree-card', layer); card.setAttribute('aria-label', '小屋的聖誕樹');
    banner(card, TITLES.tree);
    element('p', 'piece-words', card).textContent = '五位替身的吊飾都找齊了。小屋的聖誕樹上，它們一個接一個掛了上去——';
    treeCard(card, progress.volunteer.mark);
    const landed = TRIM.mine + TRIM.lower, then = (className, text, at) => { const line = element('p', `piece-words tree-then${className}`, card); line.textContent = text; line.style.setProperty('--at', `${at}s`); };
    then('', '最上面，不知道什麼時候，多了一個紅色的，寫著你的縮寫。', landed);
    then(' tree-last', '從今天起，你也是我們的一員。', landed + .7);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { TRIM.drop.forEach(at => later((at + TRIM.hang) * 1000, () => sound.play('pick'))); later(landed * 1000, () => sound.play('jingle')); }
    const done = element('button', 'cabin-letter-close', card); done.type = 'button'; done.textContent = '好 ✓';
    done.addEventListener('click', () => { card.remove(); dusk.classList.add('is-gone'); setTimeout(() => dusk.remove(), 450); sound.play('remove'); });
    done.focus({ preventScroll: true });
  }
  // The note on the empty chair: the bookcase's riddle, in Santa's hand. It goes in the clue book as it is read. Turned
  // over, its back says where he has gone.
  function chairNote() {
    if (layer.dataset.game) return;
    clue('chair-note'); sound.play('open');
    const card = element('article', 'cabin-letter chair-card', layer); card.setAttribute('aria-label', CHAIR.title);
    banner(card, TITLES.chair);
    const face = element('div', 'chair-face', card), back = element('div', 'chair-face', card);
    for (const line of CHAIR.lines) element('p', 'chair-line', face).textContent = line;
    for (const line of CHAIR.back) element('p', 'chair-line', back).textContent = line;
    for (const side of [face, back]) element('p', 'chair-sign', side).textContent = CHAIR.sign;
    back.hidden = true;
    const actions = element('div', 'chair-actions', card), turn = element('button', 'chair-flip', actions); turn.type = 'button'; turn.textContent = '翻面'; turn.setAttribute('aria-pressed', 'false');
    turn.addEventListener('click', () => {
      const over = back.hidden; sound.play('pick'); turn.setAttribute('aria-pressed', String(over));
      const swap = () => { face.hidden = over; back.hidden = !over; };
      if (still()) return swap();
      card.classList.remove('is-turning'); void card.offsetWidth; card.classList.add('is-turning'); later(200, swap);
    });
    const done = element('button', 'cabin-letter-close', actions); done.type = 'button'; done.textContent = '收好紙條 ✓';
    done.addEventListener('click', () => { card.remove(); sound.play('remove'); say(''); });
    done.focus({ preventScroll: true });
  }
  // Santa tapped, or his portrait in the corner: out, his note; with the secret waiting to be told, the telling; otherwise
  // his line and the questions, answered for where the story is now (data/cabin-talk.js): a goal's two lines and the clue
  // book, then that question is put away until the goal moves on; the others are asked once a talk.
  // Something he has been waiting to say (`calling`: his portrait in the corner hops until it is tapped) comes first.
  const asked = new Map();
  let calling = null;
  // Back in the village after going home (A or B for real): a line in the yard, and Santa's portrait calling with his
  // welcome (`TALK.back`); with welcome gifts still to find, he says so. Said once: talking to him puts it away (`chat`).
  function welcomeBack() {
    if (!finale.away) return;
    const left = GIFTS.filter(mark => !progress.ornaments.includes(mark)).length;
    const hello = finale.away === 'B' ? TALK.back.B : signedUp(progress.volunteer) ? TALK.back.partner : TALK.back.A;
    calling = `${hello}${knowsSantas(progress.story.seen) && left ? TALK.back.gifts(left) : ''}`; talk?.call(true);
    setTimeout(() => { if (cabin.where === 'yard') say(TALK.back.yard); }, 2500);
  }
  function chat() {
    if (!talk) return;
    if (!cabin.santaHome) { chairNote(); return; }
    const story = progress.story;
    if (story.opened && knowsSantas(story.seen) && !story.told) { tellSecret(); return; }
    const told = story.told, said = calling ?? (decided(finale) ? TALK.hello.after : signedUp(progress.volunteer) ? TALK.hello.partner : told ? TALK.hello.told : TALK.hello.guest);
    calling = null; talk.call(false);
    if (finale.away) { finale.away = null; save(); }
    const lines = () => [...TALK.now[goal(progress)] ?? [], TALK.book], once = new Set();
    const now = { text: TALK.asks.now, more: () => (asked.get(goal(progress)) ?? 0) < lines().length, answer: () => { const id = goal(progress), count = asked.get(id) ?? 0; asked.set(id, count + 1); return lines()[count]; } };
    const one = (id, text, answer) => ({ text, more: () => !once.has(id), answer: () => { once.add(id); return answer(); } });
    const questions = [now, one('place', TALK.asks.place, () => told ? TALK.place.told : TALK.place.guest)];
    if (story.left) questions.push(one('where', TALK.asks.where, () => TALK.where));
    // What you have come to tell him: a wish (three stamps), the last choice (all four), or going home; the card opens as he answers.
    const card = (id, text, line, then) => questions.unshift(one(id, text, () => { later(700, then); return line; }));
    if (canChoose(progress.volunteer, finale)) card('choose', ASKS.choose, ASKS.wishLine, () => choose());
    if (canGoHome(progress) && told) questions.push(one('home', ASKS.home, () => { later(700, homeward); return ASKS.homeLine; }));
    // The ending not chosen, told as "what if": your choice stays as it was.
    const other = otherEnding(finale);
    if (other) questions.push(one('other', ASKS.other, () => { later(700, () => ending(other, { whatIf: true })); return ASKS.otherLine; }));
    talk.open({ said, questions, closing: TALK.again });
  }
  // Santa tells you the secret, once: home from the reindeer (or from his chair, already in), in the chat card a line at a
  // time, each moved on by your reply, then the empty row in the register. Only the choice makes it told (and moves the
  // clue book on); either way he has asked you, so the signpost knows the way home.
  let telling = false;
  async function tellSecret() {
    if (!talk || telling || talk.telling) { talk?.show(); return; }
    telling = true;
    let opener = RETURN.chair;
    if (!cabin.santaHome) {
      say('門外傳來踩雪的腳步聲……');
      if (!(await cabin.santaReturn())) { telling = false; return; }
      onSanta('home'); opener = RETURN.door;
    }
    telling = false; say('');
    const story = progress.story, lines = [[opener, RETURN.first], ...RETURN.steps];
    if (progress.finale.unlocked && !progress.finale.twist) lines.push(RETURN.record);
    const then = () => { invite(); story.told = true; save(); notebook.refresh(); };
    // His lines told, he asks whether you will help, on a story card of its own (`helpCard`).
    talk.scene(lines, { open: () => { then(); talk.hide(); later(500, helpCard); } });
  }
  // What has been used in the room on this visit; whether the secret behind the bookcase is known. The moment enough has
  // been used for Santa to go out, the reindeer's bells ring outside the window (he goes once back in the middle).
  const used = new Set(), knows = () => knowsSantas(progress.story.seen);
  let rang = false, outward = false;
  function use(id) {
    used.add(id); const story = progress.story;
    if (rang || !santaGoes({ used: used.size, left: story.left, home: cabin.santaHome, opened: story.opened })) return;
    rang = outward = true; later(1200, () => { sound.play('jingle'); say(BELLS); });
  }
  // Rung, he goes as soon as the visitor is free (no card open, hands still a moment): the view steps back to the middle
  // of the room by itself (`calls`, below), so nobody has to know to go there.
  // Stuck for a while (nothing new saved for a minute, no card open), the one thing that shows the way where the visitor
  // is gives a little move of its own every twenty seconds (cabin-story.js `beckon`; the move is the scene's): never a
  // word, never under reduced motion, and only once it can be seen. A card just put away (the clue book, Santa's talk)
  // is given a few seconds first, so nothing seems to answer it. Something done that moves the story on: once no card is
  // open (a moment after the last is put away), the clue book's note of what comes next slides out (`remind`).
  const QUIET = 30000, EVERY = 20000, AFTER = 8000, SETTLE = 1500, FREE = 2500;
  let beckoned = 0, busy = 0, turns = 0, touched = 0, knownAt = 0, first = null, wasCarded = false;
  const narrow = matchMedia('(max-width: 700px)');
  // A card in sight (a desk's letter waits in the page hidden: that one does not count).
  const carded = () => [...stage.querySelectorAll('article:not(.is-leaving), dialog[open], .cabin-chat:not(.is-folded)')].some(node => node.getClientRects().length);
  stage.addEventListener('pointerdown', () => { touched = Date.now(); });
  // A line and a bell, then the tree (plain timers: moving on in the meantime must not lose it).
  function treeTime() { say('五個見面禮都找齊了！'); sound.play('jingle'); setTimeout(trimmed, 2200); }
  const calls = setInterval(() => {
    const now = Date.now();
    // A card or Santa's talk open: the note of what comes next waits until it is put away (it comes out again then).
    measure(); if (waiting || !caption.hidden) replace(); notebook.relay(); allEdges();
    const covered = carded();
    if (covered) { busy = now; if (notebook.tuck()) owed = true; }
    // On a phone, a card just opened folds the pocket's row away (it would lie over the card's last lines).
    if (covered && !wasCarded && narrow.matches) bag.fold();
    wasCarded = covered;
    const free = now - busy >= FREE && now - touched >= FREE && !document.hidden;
    // Santa's bells have rung: back to the middle of the room, where he gets up and goes.
    if (outward && free && cabin.santaHome && !progress.story.opened && cabin.view !== 'inside' && cabin.where === 'room') { outward = false; cabin.setView('inside'); }
    // The shift log put right: once the card is put away (or after a while), out to the room, where he comes in.
    if (knownAt && cabin.view !== 'secret') knownAt = 0;
    if (knownAt && (now - knownAt > 9000 || (now - knownAt > 3000 && now - busy >= SETTLE))) { knownAt = 0; cabin.setView('inside'); }
    // The five ornaments found: a second after the card the fifth was in is put away, wherever the visitor is (`treeTime`).
    if (treeOwed && !document.hidden && !covered && now - busy >= 1000) { treeOwed = false; treeTime(); }
    // The clue book's note comes a second and a half after what moved the story on, below whatever caption is up (waiting
    // for the caption to go held it back seven or eight seconds); not over a card, not before the job's stamp has flown into
    // the book, not in a close-up game, which is the task itself.
    if (owed && !document.hidden && now - owedAt >= 1500 && now - busy >= SETTLE && !layer.querySelector('.volunteer-stamp') && ['inside', 'outside', 'secret'].includes(cabin.view)) { owed = false; notebook.remind(); }
    if (still() || document.hidden || now - quiet < QUIET || now - beckoned < EVERY || now - busy < AFTER) return;
    const id = beckon(progress, cabin.where, { used, calling: !mail.seen, home: cabin.santaHome, turn: turns });
    if (id && cabin.beckon(id)) { beckoned = now; turns++; }
  }, 1000);
  // The clue book's "take me there": where the goal (or the side line) is waited on, and the way there. Indoors and out
  // are walked between as ever (cabin-scene.js); a card to open on arrival goes with it (`first`, `then`).
  const YARD_SPOTS = { lichen: 'mailbox', key: 'reindeer', handle: 'snowman', matches: 'stable' };
  const HERE = { jobs: '麋鹿就在這裡：照餵食表的時間先後餵牠。', wish: '麋鹿就在這裡：照餵食表的時間先後餵牠。', yard: '就在這裡了，看看四周有什麼。' };
  function route(id) {
    // (the jobs go in any order: already by the reindeer with his feeding still to do, the book goes on to the next job
    // left; it used to send the visitor to the reindeer again and again, where it did nothing, 12/17)
    const volunteer = progress.volunteer, left = TASKS.filter(each => !volunteer.tasks.includes(each));
    const next = (cabin.view === 'reindeer' && left[0] === 'lichen' && left[1]) || left[0];
    if (id === 'yard') { const left = YARD.find(each => !ever(progress.bag, each)); return left ? { view: YARD_SPOTS[left] } : null; }
    if (id === 'jobs' || id === 'wish') return next === 'letters' ? { view: 'secret', first: 'rack' } : next === 'wheel' ? { view: 'outside', then: () => start('wheel') } : next === 'hay' ? { view: 'reindeer', then: () => { loadNext = true; } } : next ? { view: 'reindeer' } : null;
    return { room: { view: 'inside' }, bookcase: { view: 'shelf' }, log: { view: 'secret', first: 'log' }, secret: { view: 'inside' }, join: { view: 'secret', first: 'register' }, choose: { view: 'inside', then: () => choose() }, cord: { view: 'secret', first: 'record' }, reread: { view: 'secret', first: 'record' } }[id] ?? null;
  }
  let arrive = null;
  function go(id) {
    const way = route(id); if (!way) return;
    if (way.view === 'secret' && progress.story.shut) swing(true);
    first = way.first ?? null; arrive = way.then ?? null;
    if (way.view === 'reindeer' && arrive) { arrive(); arrive = null; if (cabin.view === 'reindeer') { start('reindeer'); return; } }
    if (cabin.view === way.view) {
      const then = arrive; arrive = null; if (first) { start(way.view); } then?.();
      // (already there, with nothing to open: a line saying so, not a button that seems to do nothing)
      if (!first && !then) hereAlready(id);
      return;
    }
    cabin.setView(way.view);
  }
  function start(id) { leave(); if (!games[id]) return; layer.dataset.game = id; cleanup = games[id]() || (() => {}); }
  // (the book's "take me there" pressed where the visitor already is: a line saying so, for a while)
  function hereAlready(id) { say(HERE[id] ?? HERE.yard); later(4200, () => { if (!layer.dataset.game) say(''); }); }
  function leave() { timers.forEach(clearTimeout); timers.clear(); theatre?.close(); theatre = null; card = null; cleanup(); cleanup = () => {}; bag.clear(); layer.replaceChildren(caption); say(''); delete layer.dataset.game; }
  return {
    enter: start,
    leave,
    // The world signpost tapped in the yard: what it says, and for a visitor who knows the secret, the way home.
    signpost,
    // Santa tapped in the room, or his portrait in the corner; and his note, from the corner while he is out.
    chat,
    chairNote,
    // Arrived in the yard with Santa's letter still unread: the mailbox's flag springs up with a snap to call the visitor over.
    arrived() { if (mail.seen) return; cabin.mailCall(); later(950, () => sound.play('snap')); },
    // A line about something tapped in the village or the room; it fades on its own and never covers a game.
    // `id`: what was tapped; the wish board's thank-you note goes in the clue book.
    note(text, id) { if (id === 'wish-board') clue('wish-board'); if (layer.dataset.game) return; timers.forEach(clearTimeout); timers.clear(); say(text); later(4200, () => { if (!layer.dataset.game) say(''); }); },
    // Back in the middle of the room: after enough has been used there, Santa goes out to see to the reindeer (the rule is
    // in cabin-story.js). The story is decided here, never by the chat.
    inRoom() {
      const story = progress.story;
      if (arrive) { const then = arrive; arrive = null; later(900, then); return; }
      if (GIFTS.every(mark => progress.ornaments.includes(mark)) && !progress.tree) { later(900, trimmed); return; }
      // Back with Santa still out: his note is still on the chair (and in the clue book).
      if (story.left && !story.opened && !cabin.santaHome) clue('chair-note');
      // Back from the old page, Santa (if he is in) has a word about Holly: his portrait calls you over; once.
      if (heardHolly && cabin.santaHome) { heardHolly = false; calling = SANTA_ON_HOLLY; talk?.call(true); return; }
      // All four jobs done, he asks once what comes next, on a card of its own.
      if (canStay(progress.volunteer, finale) && !finale.asked && cabin.santaHome) { later(900, () => choose(true)); return; }
      // Once the secret is known, Santa tells you about it (`tellSecret`): it opens his talk in the corner, which no tap elsewhere
      // can cut short, and goes on where it was if the card was folded away.
      if (story.opened && knowsSantas(story.seen) && !story.told) { if (talk?.telling) talk.show(); else later(700, tellSecret); return; }
      if (!santaGoes({ used: used.size, left: story.left, home: cabin.santaHome, opened: story.opened })) return;
      later(900, async () => {
        say(GOING);
        if (!(await cabin.santaLeave())) return;
        story.left = true; save(); onSanta('away'); notebook.refresh();
        say('搖椅還輕輕晃著，椅子上留了一張紙條。'); later(2000, chairNote);
      });
    },
    // Leaving the house before the bookcase has opened, Santa is back in his chair the next time you come in.
    outside() {
      if (!progress.story.opened && !cabin.santaHome) { cabin.santaBack(); onSanta('home'); }
      if (arrive) { const then = arrive; arrive = null; later(1300, then); }
      // Going outside ends nothing: the way home is chosen at the world signpost (`signpost`).
    },
    get opened() { return progress.story.opened; },
    // The sleigh tapped in the yard: a volunteer goes over to it by the reindeer, its rack open (before signing up it only
    // has its line, `note`).
    get canLoad() { return signedUp(progress.volunteer) || progress.volunteer.tasks.includes('hay'); },
    loadSleigh() { loadNext = true; cabin.setView('reindeer'); },
    // Tapped while it stands broken, the big wheel opens to be mended instead of saying its line; once mended, its gearbox
    // can be opened and its gears set again (stamped only the first time).
    get wheelBroken() { return pending(progress.volunteer, 'wheel'); },
    get wheelOpen() { return pending(progress.volunteer, 'wheel') || progress.volunteer.tasks.includes('wheel'); },
    // Coming back shows the yard as it was left: the snowman in his outfit, finished corners finished, the reindeer fed at
    // his trough (and stepped aside), the snowman's drift dug, the crank on the barn's winch.
    restore(ids) {
      ids.forEach(id => corners.add(id));
      welcomeBack();
      const had = id => ever(progress.bag, id), gone = id => had(id) && !holds(progress.bag, id);
      for (const place of Object.keys(PLACES)) cabin.dress(place, progress.outfit[place]);
      cabin.hoist(progress.hoist.locked ? 1 : 0); cabin.fitCrank(gone('handle')); if (gone('matches')) cabin.light(true);
      if (ids.includes('mailbox') || had('lichen') || progress.clues.includes('care-note')) { cabin.repaint('mailbox', { read: true }); cabin.mailFlag(false); mail.seen = true; }
      if (gone('lichen')) { cabin.repaint('trough', had('key') ? { eaten: true, taken: true } : { eaten: true }); cabin.reindeerStep(true, true); }
      if (had('handle')) cabin.repaint('snow-pile', { dug: true });
      if (progress.volunteer.tasks.includes('hay')) cabin.repaint('sleigh', { loaded: true });
      if (progress.tree) cabin.restyle('tree', { trimmed: true });
      // The desk's drawer with its key turned and its magnifier and blotter taken; the music box's drawer, its catch undone and Nils's star found.
      cabin.drawer('desk', { front: gone('key') ? { key: true } : {}, inside: { taken: had('magnifier'), blotter: had('blotter') } });
      cabin.drawer('barn', { inside: had('matches') ? { taken: true } : {} });
      cabin.drawer('musicbox', { front: progress.placed.includes('musicbox-catch') ? { undone: true } : {}, inside: progress.ornaments.includes('N') ? { empty: true } : {} });
      cabin.placeBooks(progress.story.shelf); if (progress.story.opened) cabin.openBookcase(!progress.story.shut, false);
      cabin.wheelBroken(pending(progress.volunteer, 'wheel'), false);
      if (progress.finale.stayed) { cabin.repaint('secret-tags', { mine: true }); cabin.repaint('secret-hats', { mine: true }); }
    },
    destroy() { clearInterval(calls); clearTimeout(sayTimer); clearTimeout(sayGone); clearTimeout(nextLine); stage.removeEventListener('pointerdown', acted, true); document.removeEventListener('keydown', acted, true); watchCards.disconnect(); sized.disconnect(); leave(); notebook.destroy(); bag.destroy(); sound.destroy(); layer.remove(); caption.remove(); },
  };
}
