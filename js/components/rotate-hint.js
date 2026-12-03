// A gentle suggestion for a phone held upright on the Santa page: a paper phone turns from upright to sideways over a
// little curved arrow, with a few paper snowflakes drifting by, and a line saying the cabin shows more that way. Nothing
// is forced: "直著玩也可以" puts it away, and turning the phone does too. Shown once a tab (sessionStorage). The phone
// is its own paper layer and only it turns (transform); with reduced motion it simply lies sideways, still.
import { paperLayer, shape } from './paper-art.js';
import { banner } from './cabin-banner.js';
import { TITLES } from '../data/cabin-titles.js';

const KEY = 'holy-merry:cabin:turn';
const PAPER = { paper: { scale: .3, grain: .45, shadow: .25 }, eager: true };
export const upright = matchMedia('(orientation: portrait) and (max-width: 700px) and (pointer: coarse)');
const el = (tag, className, parent, text) => { const node = document.createElement(tag); node.className = className; if (text) node.textContent = text; parent.append(node); return node; };

// The phone, upright in a 60 × 100 box: a kraft-edged cream body, and on its screen the snowy village at dusk in a few
// pieces (a pale sky, a snow hill, the red-roofed cabin with a lit window, a fir).
function phone(g) {
  shape('rect', { x: 4, y: 2, width: 52, height: 96, rx: 9, fill: '#c9ae80' }, g);
  shape('rect', { x: 6, y: 3, width: 48, height: 92, rx: 8, fill: '#f3e3c3' }, g);
  shape('rect', { x: 10, y: 12, width: 40, height: 72, rx: 3, fill: '#dfeef3' }, g);
  shape('path', { d: 'M10 66Q24 58 36 62T50 60V84H10Z', fill: '#fbf8f1' }, g);
  shape('path', { d: 'M18 64V54H32V64Z', fill: '#e9d3b0' }, g);
  shape('path', { d: 'M15 55L25 46 35 55Z', fill: '#b5443c' }, g);
  shape('rect', { x: 22, y: 57, width: 5, height: 5, fill: '#e0b04f' }, g);
  shape('path', { d: 'M42 46L47 58H37Z', fill: '#4f7d68' }, g);
  shape('circle', { cx: 30, cy: 90, r: 2.2, fill: '#c9ae80' }, g);
  shape('rect', { x: 24, y: 7, width: 12, height: 2, rx: 1, fill: '#c9ae80' }, g);
}
// Behind it, 140 × 120: the curved arrow round the phone's corner, from upright to sideways, in red pencil.
function arrow(g) {
  shape('path', { d: 'M96 26C118 34 128 54 124 78', fill: 'none', stroke: '#b5443c', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
  shape('path', { d: 'M116 72L124 82 131 70', fill: 'none', stroke: '#b5443c', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
}
// A paper snowflake, 20 × 20: three strokes crossing.
function flake(g) { for (const a of [0, 60, 120]) { const c = Math.cos(a * Math.PI / 180) * 8, s = Math.sin(a * Math.PI / 180) * 8; shape('path', { d: `M${10 - c} ${10 - s}L${10 + c} ${10 + s}`, stroke: '#fbf8f1', 'stroke-width': 2.2, 'stroke-linecap': 'round' }, g); } }

// Opens over `host` when the phone is held upright and it has not been put away this tab; `then` runs once it is gone
// (at once if it never opens). Returns its `stop`.
export function askToTurn(host, then = () => {}) {
  let seen = false; try { seen = sessionStorage.getItem(KEY) === '1'; } catch { /* ask anyway */ }
  if (seen || !upright.matches) { then(); return () => {}; }
  const veil = el('div', 'turn-veil', host), card = el('article', 'cabin-letter turn-card', veil); card.setAttribute('aria-label', TITLES.turn[1]);
  banner(card, TITLES.turn);
  const scene = el('div', 'turn-scene', card); scene.setAttribute('aria-hidden', 'true');
  paperLayer(el('span', 'turn-arrow', scene), '0 0 140 120', '', arrow, PAPER);
  paperLayer(el('span', 'turn-phone', scene), '0 0 60 100', '', phone, PAPER);
  for (let i = 0; i < 3; i++) { const bit = el('span', 'turn-flake', scene); bit.style.setProperty('--i', i); paperLayer(bit, '0 0 20 20', '', flake, PAPER); }
  // In two phrases, so a narrow card breaks the line only after the comma.
  const words = el('p', 'turn-words', card); for (const phrase of ['把手機轉成橫的，', '小屋和整座村子都看得更完整。']) el('span', '', words, phrase);
  const ok = el('button', 'register-sign is-quiet turn-skip', card, '直著玩也可以'); ok.type = 'button';
  let done = false;
  const stop = () => {
    if (done) return; done = true; upright.removeEventListener('change', turned);
    try { sessionStorage.setItem(KEY, '1'); } catch { /* this visit only */ }
    veil.classList.add('is-gone'); setTimeout(() => veil.remove(), 450); then();
  };
  const turned = () => { if (!upright.matches) stop(); };
  ok.addEventListener('click', stop); upright.addEventListener('change', turned);
  return stop;
}
