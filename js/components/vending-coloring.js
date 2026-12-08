// The vending machine's coloring drawings (docs/VENDING-MARKET.md): its four things as little pictures for its round
// buttons, coloured in with the same hand-drawn lines and crayon grain as the workshop's sheets, and the sheet worked out
// ahead while a thing is delivered. The workshop itself, where a thing is coloured, is the React studio
// (src/components/Studio/Studio.jsx, docs/STUDIO-REACT.md).
import { NS } from './paper-art.js';
import { PAGES } from '../data/coloring-pages.js';
import { waveredPage } from './hand-line.js';
import { BLANK } from '../services/vending-works.js';

const INK = '#5b3d2e';
const circle = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
const star = (cx, cy, outer, inner) => `M${Array.from({ length: 10 }, (_, i) => { const a = Math.PI * i / 5 - Math.PI / 2, r = i % 2 ? inner : outer; return `${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`; }).join('L')}Z`;
// The machine's own little pictures of the four things (its round buttons, vending-papercraft.js): each its parts, bottom
// to top, and its ink lines (not coloured: eyes, smiles, icing, twigs). The workshop's pages are data/coloring-pages.js.
export const DRAWINGS = {
  stocking: {
    parts: [
      'M88 100H212V232C246 238 270 252 272 282C274 314 246 330 214 330H150C112 330 88 304 88 268Z',
      'M88 252C88 300 110 326 146 330C130 312 122 290 122 266C122 254 110 248 88 252Z',
      'M214 330C246 330 274 314 272 282C270 266 262 256 250 248C244 276 236 306 214 330Z',
      star(150, 176, 36, 15),
      'M82 40H218Q226 40 226 48V92Q226 100 218 100H82Q74 100 74 92V48Q74 40 82 40Z',
      'M140 12H160Q166 12 166 18V40H134V18Q134 12 140 12Z',
    ],
    ink: ['M96 70Q120 62 144 70T192 70T212 66'],
  },
  tree: {
    parts: [
      'M150 176L258 284H42Z', 'M150 110L234 206H66Z', 'M150 58L208 136H92Z',
      'M134 284H166V310H134Z', 'M108 310H192L184 346H116Z', star(150, 44, 26, 11),
      circle(130, 118, 8), circle(172, 128, 8), circle(112, 186, 10), circle(188, 176, 9), circle(100, 262, 11), circle(150, 236, 10), circle(200, 266, 11),
    ],
    ink: ['M96 162Q150 184 204 160', 'M66 244Q150 274 234 244'],
  },
  gingerbread: {
    parts: [
      'M150 30C178 30 196 52 196 78C196 96 188 110 176 118C196 120 222 124 244 132C262 138 264 166 244 170C222 174 202 168 186 166L190 214C204 240 222 270 232 296C240 318 216 332 202 316C186 296 170 270 150 252C130 270 114 296 98 316C84 332 60 318 68 296C78 270 96 240 110 214L114 166C98 168 78 174 56 170C36 166 38 138 56 132C78 124 104 120 124 118C112 110 104 96 104 78C104 52 122 30 150 30Z',
      circle(128, 90, 8), circle(172, 90, 8),
      'M150 140L124 126V154Z', 'M150 140L176 126V154Z', circle(150, 140, 7),
      circle(150, 178, 8), circle(150, 206, 8), circle(150, 234, 8),
    ],
    ink: [circle(134, 72, 4.5), circle(166, 72, 4.5), 'M134 96Q150 110 166 96', 'M58 150l7-8 7 8 7-8', 'M222 150l7-8 7 8 7-8', 'M84 306l7-8 7 8', 'M202 306l7-8 7 8'],
  },
  snowman: {
    parts: [
      circle(150, 272, 78), circle(150, 150, 52),
      'M100 190C128 206 172 206 200 190L202 210C172 226 128 226 98 210Z', 'M168 210L188 262L170 268L152 216Z',
      'M116 50H184V108H116Z', 'M116 90H184V106H116Z', 'M96 106H204Q210 106 210 112V116Q210 122 204 122H96Q90 122 90 116V112Q90 106 96 106Z',
      'M150 158L196 168L150 176Z', circle(150, 248, 7), circle(150, 276, 7), circle(150, 304, 7),
    ],
    ink: [circle(134, 142, 4.5), circle(166, 142, 4.5), 'M76 238L30 206M46 216L38 198', 'M224 238L270 206M254 216L262 198'],
  },
};
// Each drawing coloured in, for the vending machine's round buttons (vending-papercraft.js): a colour for every part, in order.
export const ICONS = {
  stocking: ['#b5443c', '#fbf3df', '#fbf3df', '#e0b04f', '#fbf3df', '#3f6653'],
  tree: ['#3f6653', '#4f7d68', '#3f6653', '#8a5a3c', '#b5443c', '#e0b04f', '#b5443c', '#e0b04f', '#9fbdd2', '#b5443c', '#e0b04f', '#9fbdd2', '#b5443c'],
  gingerbread: ['#c0864f', '#e9b6b0', '#e9b6b0', '#b5443c', '#b5443c', '#a8423b', '#fbf3df', '#fbf3df', '#fbf3df'],
  snowman: ['#fbf8f1', '#fbf8f1', '#b5443c', '#a8423b', '#3b3438', '#b5443c', '#3b3438', '#d9844d', '#3b3438', '#3b3438', '#3b3438'],
};
const svg = (name, attributes, parent) => { const node = document.createElementNS(NS, name); for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value); parent?.append(node); return node; };
// The two filters every drawing is seen through: the hand's waver (the same noise for fills and lines, so they stay
// together) and, over the fills, the crayon's grain: flecks the colour of the paper where the wax did not catch.
function filters(art, id) {
  const defs = svg('defs', {}, art);
  const hand = svg('filter', { id: `${id}-hand`, x: '-3%', y: '-3%', width: '106%', height: '106%' }, defs);
  svg('feTurbulence', { type: 'fractalNoise', baseFrequency: '.045', numOctaves: 2, seed: 7, result: 'wobble' }, hand);
  svg('feDisplacementMap', { in: 'SourceGraphic', in2: 'wobble', scale: 3, xChannelSelector: 'R', yChannelSelector: 'G' }, hand);
  const grain = svg('filter', { id: `${id}-grain`, x: '-3%', y: '-3%', width: '106%', height: '106%' }, defs);
  svg('feTurbulence', { type: 'fractalNoise', baseFrequency: '.045', numOctaves: 2, seed: 7, result: 'wobble' }, grain);
  svg('feDisplacementMap', { in: 'SourceGraphic', in2: 'wobble', scale: 3, xChannelSelector: 'R', yChannelSelector: 'G', result: 'drawn' }, grain);
  svg('feTurbulence', { type: 'fractalNoise', baseFrequency: '.9 .55', numOctaves: 3, seed: 11, result: 'noise' }, grain);
  svg('feColorMatrix', { in: 'noise', type: 'matrix', values: '0 0 0 0 .98  0 0 0 0 .95  0 0 0 0 .88  0 0 0 -3.4 1.62', result: 'flecks' }, grain);
  svg('feComposite', { in: 'flecks', in2: 'drawn', operator: 'in', result: 'paper' }, grain);
  const merge = svg('feMerge', {}, grain); svg('feMergeNode', { in: 'drawn' }, merge); svg('feMergeNode', { in: 'paper' }, merge);
  // (and the grain alone, for a part under the hand's waver already)
  const flecks = svg('filter', { id: `${id}-flecks`, x: '-3%', y: '-3%', width: '106%', height: '106%' }, defs);
  svg('feTurbulence', { type: 'fractalNoise', baseFrequency: '.9 .55', numOctaves: 3, seed: 11, result: 'noise' }, flecks);
  svg('feColorMatrix', { in: 'noise', type: 'matrix', values: '0 0 0 0 .98  0 0 0 0 .95  0 0 0 0 .88  0 0 0 -3.4 1.62', result: 'specks' }, flecks);
  svg('feComposite', { in: 'specks', in2: 'SourceGraphic', operator: 'in', result: 'paper' }, flecks);
  const over = svg('feMerge', {}, flecks); svg('feMergeNode', { in: 'SourceGraphic' }, over); svg('feMergeNode', { in: 'paper' }, over);
}
// A drawing coloured in (ICONS), with the same hand-drawn lines and crayon grain as on the desk, as SVG source.
export function drawingSvg(id) {
  const art = svg('svg', { xmlns: NS, viewBox: '0 0 300 360', width: 300, height: 360 }), key = `icon-${id}`, drawing = DRAWINGS[id];
  filters(art, key);
  const fills = svg('g', { filter: `url(#${key}-grain)` }, art);
  drawing.parts.forEach((d, i) => svg('path', { d, fill: ICONS[id][i] ?? BLANK }, fills));
  const lines = svg('g', { fill: 'none', stroke: INK, 'stroke-width': 7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', filter: `url(#${key}-hand)` }, art);
  for (const d of [...drawing.parts, ...drawing.ink]) svg('path', { d, ...(d.endsWith('Z') && drawing.ink.includes(d) ? { fill: INK } : {}) }, lines);
  return new XMLSerializer().serializeToString(art);
}
// Worked out ahead (while the machine delivers it), so the sheet opens at once: the page's wavered lines (hand-line.js).
export function prepareSheet(id) {
  const page = PAGES[id]; if (!page) return;
  const work = () => { try { waveredPage(page); } catch { /* worked out when the sheet opens instead */ } };
  if ('requestIdleCallback' in window) requestIdleCallback(work, { timeout: 1500 }); else setTimeout(work, 200);
}
