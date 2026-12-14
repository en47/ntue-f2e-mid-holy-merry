// The endings, each told in a little paper theatre over the whole page: the page goes dark, a pop-up diorama stands up a
// layer at a time (sky, hills, the village, the snow in front) and plays its scene, while the words are written in beside
// it a character at a time under the ending's title in paper letters. Skipping (the button or Esc) puts every piece where
// it ends; under reduced motion the scene simply stands finished. The pieces are in cabin-ending-art.js and their moves in
// santa.css; which ending, and when, is decided by cabin-story.js (through cabin-play.js). A true telling of B or C
// (`truth`) goes on into a second act once the first has played: the village at night, every name lit and the light passed
// on to every window, with Holly's letter, then the last line.
import { mountTitleArt } from './title-art.js';
import { holly, paperLayer, shape } from './paper-art.js';
import { reveal } from './cabin-paper.js';
import { PASS, VILLAGE, frame, goingHome, miracle, stayingOn, wishGranted } from './cabin-ending-art.js';
import { ENDINGS, HOLLY, THEATRE, TRUTH, WISHES } from '../data/cabin-finale.js';
import { NEXT_SEASON } from '../data/cabin-secret.js';

const SCENES = { A: goingHome, B: wishGranted, C: stayingOn };
// The second act's length and when its last window is lit (cabin-ending-art.js `miracle`).
const ACT = { length: 17, last: PASS.from + VILLAGE.length * PASS.step + PASS.travel };
const PACE = .055, PAUSE = .6;
// Holly's envelope, opened (140 × 100): its flap up, her red seal broken in two, your initial on its front. The ribbon the
// last line is written on (420 × 70, stretched): a cream band with its ends cut in a swallowtail and folded under.
const SOFT = { paper: { scale: .4, grain: .4, shadow: .25 }, eager: true };
function openEnvelope(g) {
  shape('path', { d: 'M12 34L70 4 128 34Z', fill: '#e9d6ae' }, g);
  shape('path', { d: 'M10 34H130V94H10Z', fill: '#f7ead0' }, g);
  shape('path', { d: 'M10 34L70 70 130 34', fill: 'none', stroke: '#d8c29a', 'stroke-width': 2 }, g);
  for (const [x, r] of [[63, -18], [77, 14]]) shape('path', { d: `M${x - 7} 26A8 8 0 0 1 ${x + 7} 26L${x + 5} 34H${x - 5}Z`, fill: '#b5443c', transform: `rotate(${r} ${x} 30)` }, g);
}
function ribbonLine(g) {
  shape('path', { d: 'M0 14H34L24 36 34 58H0L10 36Z', fill: '#c9b48a' }, g);
  shape('path', { d: 'M420 14H386L396 36 386 58H420L410 36Z', fill: '#c9b48a' }, g);
  shape('path', { d: 'M24 8H396V56H24Z', fill: '#fbf3df' }, g);
  shape('path', { d: 'M24 14H396M24 50H396', stroke: '#b5443c', 'stroke-width': 1.4, opacity: .55 }, g);
}
const element = (tag, className, parent, text) => { const node = document.createElement(tag); node.className = className; if (text) node.textContent = text; parent?.append(node); return node; };

export function endingTheatre({ host, ending, truth = false, only = false, leaving = false, mark = '', both = false, wish = null, sound, onClose = () => {} }) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, before = document.activeElement, timers = new Set();
  // The dialog itself takes the focus as it opens (Tab reaches 跳過 next), so nothing is ringed while the scene plays.
  const theatre = element('dialog', 'ending-theatre', host); theatre.dataset.ending = ending; theatre.tabIndex = -1;
  let started = 0, length = 0, playing = true, raise = null, steered = false;
  for (const type of ['wheel', 'touchmove', 'keydown']) theatre.addEventListener(type, () => { steered = true; }, { passive: true });
  const after = (seconds, fn) => { const id = setTimeout(() => { timers.delete(id); fn(); }, seconds * 1000); timers.add(id); };
  // A line written in a character at a time from `at` seconds (in someone's `hand`); screen readers get it whole.
  // Returns when it is done.
  function write(parent, className, text, at, { pace = PACE, hand } = {}) {
    const line = element('p', className, parent); element('span', 'sr-only', line, text); if (hand) line.dataset.hand = hand;
    const ink = element('span', 'theatre-ink', line); ink.setAttribute('aria-hidden', 'true');
    [...text].forEach((char, i) => { element('span', 'theatre-char', ink, char).style.setProperty('--at', `${(at + i * pace).toFixed(3)}s`); });
    // (a long telling scrolls along as it is written, so its last lines are never left below; not once the visitor scrolls)
    if (!still) after(at, () => { if (!steered) reveal(line); });
    return at + text.length * pace + PAUSE;
  }
  function build() {
    const { title, en, lines, sign } = ENDINGS[ending];
    steered = false; theatre.replaceChildren(); theatre.className = 'ending-theatre'; theatre.setAttribute('aria-label', only ? `${TRUTH.star}：Christmas Miracle` : `${title}：${en}`);
    const skip = element('button', 'theatre-skip', theatre, THEATRE.skip); skip.type = 'button';
    const scene = element('div', 'theatre-scene', theatre); scene.setAttribute('aria-hidden', 'true');
    const play = SCENES[ending](scene, { mark, both, wish }); frame(scene);
    const words = element('div', 'theatre-words', theatre);
    // (its holly is a piece of its own, so it goes up with the words when a long telling is scrolled)
    // (its size is set here too: should the page's style sheet lag a step behind, a bare picture would fill the whole page)
    const corner = element('div', 'theatre-holly-corner', words); corner.setAttribute('aria-hidden', 'true');
    Object.assign(corner.style, { position: 'absolute', left: '.3rem', top: '.2rem', width: '4.2rem', aspectRatio: '80 / 70', pointerEvents: 'none' });
    paperLayer(corner, '0 0 80 70', '', g => holly(g, 38, 34, .9), SOFT);
    // A page of words for each act (docs/SANTA-POLISH-1212.md 15): the ending's own; and, told true, the truth's, which takes
    // its place as the second act begins (the first page goes, the second comes in its stead, so nothing has to be scrolled
    // past the frame). Watched again on its own (`only`), the truth's page is the only one, and the night comes at once.
    const page = (className, key, heading, kicker, drop) => {
      const sheet = element('div', `theatre-page ${className}`, words), title = element('h2', 'theatre-title', sheet, heading);
      mountTitleArt(title, key);
      const art = title.querySelector('.title-art'); art.style.maxWidth = `calc(5.6rem * ${art.style.aspectRatio})`;
      title.querySelectorAll('.title-letter').forEach((letter, i) => { letter.style.animationDelay = ''; letter.style.setProperty('--drop', `${(drop + i * .07).toFixed(2)}s`); letter.style.setProperty('--wobble', `${-(i * 1.37) % 3.4}s`); });
      const line = element('p', 'theatre-kicker', sheet, kicker); line.style.setProperty('--at', `${(drop + 1).toFixed(2)}s`);
      return sheet;
    };
    // (each note as the paper it was written on, come in as its first word is: `piece`)
    const piece = (parent, className, from) => { const node = element('div', `theatre-piece-paper ${className}`, parent); node.style.setProperty('--at', `${from.toFixed(3)}s`); return node; };
    // (the words start as soon as the title and its line are in, not a beat later)
    let at = Math.min(play.text, 2.6), over = play.length;
    if (!only) {
      const first = page('is-first', `ending-${ending.toLowerCase()}`, en, truth ? `${title}${TRUTH.kicker}` : title, 1.2);
      for (const line of lines) at = write(first, 'theatre-line', line, at);
      if (sign) at = write(first, 'theatre-line theatre-sign', sign, at);
      // B: the note left by whoever granted the wish, once it is pinned up. C: next season's night shift, signed.
      if (ending === 'B') { const given = WISHES.find(each => each.id === wish) || WISHES[2], from = Math.max(at, play.note); at = write(piece(first, 'theatre-pinned', from), 'theatre-line theatre-note', `「${given.note}」——\u00a0${given.by}`, from, { hand: given.hand }); }
      if (ending === 'C') { const from = Math.max(at, play.log); at = write(piece(first, 'theatre-tagline', from), 'theatre-line theatre-log', `${NEXT_SEASON.date}　${NEXT_SEASON.shift}　${mark}.`, from, { hand: 'you' }); }
    }
    if (truth || only) {
      const start = only ? .2 : Math.max(play.length - .5, at + 1);
      raise = () => {
        raise = null;
        const act = document.createElement('div'); act.className = 'theatre-act'; scene.insertBefore(act, scene.querySelector('.theatre-frame'));
        miracle(act, { mark }); sound.song?.('truth');
      };
      after(start, () => raise?.());
      // The page turns as the night comes (at once when it is the only one).
      const turn = only ? 0 : start + 1.2;
      if (!only) after(turn, () => { words.classList.add('is-turned'); words.scrollTop = 0; });
      const second = page(only ? 'is-truth is-only' : 'is-truth', 'ending-truth', 'Christmas Miracle', only ? TRUTH.star : `${title}${TRUTH.kicker}`, turn + .4);
      at = turn + 2.2;
      // The narration says a letter was found; the letter itself on a ruled leaf of its own, in Holly's hand, under the
      // envelope it came in (your initial on it); the last line on a ribbon, in red, slowly.
      for (const line of TRUTH.lines) at = write(second, 'theatre-line', line, at);
      const letter = piece(second, 'theatre-holly', at), cover = element('div', 'holly-envelope', letter);
      paperLayer(cover, '0 0 140 100', '', openEnvelope, SOFT); element('span', 'holly-envelope-mark', cover, `${mark}.`).setAttribute('aria-hidden', 'true');
      for (const line of [HOLLY.greeting(mark), HOLLY.body, both ? HOLLY.both : HOLLY.one]) at = write(letter, 'theatre-line theatre-letter', line, at, { hand: 'h' });
      at = write(letter, 'theatre-line theatre-letter theatre-sign', HOLLY.sign, at, { hand: 'h' });
      const from = Math.max(at, start + ACT.last), ribbon = piece(second, 'theatre-ribbon', from);
      paperLayer(element('div', 'theatre-ribbon-paper', ribbon), '0 0 420 70', '', ribbonLine, { ...SOFT, preserveAspectRatio: 'none' });
      at = write(ribbon, 'theatre-line theatre-last', THEATRE.last, from, { pace: .14 });
      over = start + ACT.length;
    }
    // The scene may go on a little after the last word; the way out comes about 1.5 s after the last word is written (`at` already holds a .6 s pause), not after the scene.
    length = Math.max(over, at + .4); const told = Math.min(length, at + .9); theatre.style.setProperty('--end', `${told.toFixed(2)}s`);
    const actions = element('div', 'theatre-actions', words);
    const again = element('button', 'theatre-again', actions, THEATRE.again), close = element('button', 'theatre-close', actions, leaving ? THEATRE.keep : THEATRE.close);
    again.type = 'button'; close.type = 'button';
    skip.addEventListener('click', finish);
    again.addEventListener('click', () => { sound.play('pick'); timers.forEach(clearTimeout); timers.clear(); build(); });
    close.addEventListener('click', () => end());
    started = performance.now(); playing = true;
    if (still) finish(); else after(told, done);
    // A little tune from the music box while the site's music is off (it slows and stops once the scene is over);
    // with the music on, a bell as the title falls in.
    // Its own song for each ending (cabin-sound.js `SONGS`); a true telling turns to Silent Night as its second act begins.
    sound.song?.(ending);
  }
  function done() {
    if (theatre.classList.contains('is-done')) return;
    theatre.classList.add('is-done');
    const active = document.activeElement;
    if (active === theatre || !theatre.contains(active) || active.classList.contains('theatre-skip')) theatre.querySelector('.theatre-close').focus({ preventScroll: true });
  }
  // Everything to where it ends: the finished pieces stop there, the snow and the waving go on.
  function finish() {
    if (theatre.querySelector('.theatre-page.is-truth:not(.is-only)')) theatre.querySelector('.theatre-words').classList.add('is-turned');
    // (the buttons' fade starts over from now, so they still come in gently after a skip)
    const actions = theatre.querySelector('.theatre-actions');
    if (actions && !still) { actions.style.animation = 'none'; void actions.offsetWidth; actions.style.animation = ''; }
    theatre.classList.add('is-skipped'); started = performance.now() - length * 1000; timers.forEach(clearTimeout); timers.clear(); raise?.(); done(); }
  function end(chain = true) {
    if (!theatre.isConnected) return;
    playing = false; timers.forEach(clearTimeout); timers.clear(); sound.stopSong?.();
    if (theatre.open) theatre.close();
    theatre.remove(); document.documentElement.classList.remove('theatre-open');
    if (before?.isConnected) before.focus({ preventScroll: true });
    sound.play('remove'); if (chain) onClose();
  }
  // Esc skips to the end, and once it is over goes back; it stops here, so the room behind keeps its own Esc.
  const escape = () => { if (theatre.classList.contains('is-done')) end(); else finish(); };
  theatre.addEventListener('keydown', event => { if (event.key !== 'Escape') return; event.preventDefault(); event.stopPropagation(); escape(); });
  theatre.addEventListener('cancel', event => { event.preventDefault(); escape(); });
  build();
  document.documentElement.classList.add('theatre-open');
  try { theatre.showModal(); } catch { theatre.setAttribute('open', ''); }
  (still ? theatre.querySelector('.theatre-close') : theatre).focus({ preventScroll: true });
  return { close: () => end(false) };
}
