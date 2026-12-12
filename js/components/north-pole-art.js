// The North Pole's paper pieces (docs/MAILBOX.md): the six avatars a visitor can choose, the six pages' icons for the
// phone's menu, the account card's small icons, and the mailbox: inside the North Pole post office (its wall, window,
// title board, drawer cabinet, cork board, counter and gold postbox), the pass, the postmarks
// and the letters. Each is a drawing for paperLayer (paper-art.js),
// cut once into a picture like every other piece of paper on the site.
import { holly, pine, shape } from './paper-art.js';
import { star, snowyFir } from './paper-props.js';

const P = (d, fill, g, extra = {}) => shape('path', { d, fill, ...extra }, g);
const C = (cx, cy, r, fill, g, extra = {}) => shape('circle', { cx, cy, r, fill, ...extra }, g);
const E = (cx, cy, rx, ry, fill, g, extra = {}) => shape('ellipse', { cx, cy, rx, ry, fill, ...extra }, g);
export const PAPER = { paper: { scale: .5, grain: .45, shadow: .25 }, eager: true };
export const SOFT = { paper: { scale: .7, grain: .4, shadow: .2 }, eager: true };

// Santa's face on its own (no card under it), in the avatars' 100 × 100: the avatar, and the picture shown when the site is
// shared (share-art.js).
export function santaFace(g) {
  E(50, 56, 17, 15, '#f3cfa8', g);
  P('M30 58C28 74 38 86 50 87C62 86 72 74 70 58C66 66 58 69 50 69C42 69 34 66 30 58Z', '#fffdf8', g);
  P('M28 42C30 28 38 18 50 15C62 12 74 18 80 32L74 35C70 26 64 23 60 24C66 30 70 36 72 42Z', '#c0443b', g);
  P('M23 40Q50 33 77 40Q79 45 77 50Q50 44 23 50Q21 45 23 40Z', '#fffdf8', g); C(78, 37, 5.5, '#fffdf8', g);
  for (const [a, b] of [[38, 47], [53, 62]]) P(`M${a} 51Q${(a + b) / 2} 48 ${b} 51`, 'none', g, { stroke: '#fffdf8', 'stroke-width': 2.6, 'stroke-linecap': 'round' });
  C(43, 55, 2.3, '#2e2420', g); C(57, 55, 2.3, '#2e2420', g);
  C(38, 61, 3.4, '#e6998a', g, { opacity: .75 }); C(62, 61, 3.4, '#e6998a', g, { opacity: .75 });
  P('M50 65C46 61 38 61 35 65C40 69 46 69 50 65ZM50 65C54 61 62 61 65 65C60 69 54 69 50 65Z', '#fffdf8', g);
  E(50, 62, 4.2, 3.4, '#d77a6e', g);
  P('M47 72Q50 74 53 72', 'none', g, { stroke: '#d9c8b4', 'stroke-width': 1.6, 'stroke-linecap': 'round' });
}

// ——— the six avatars (on a cream paper disc) ———
const disc = g => { C(50, 50, 47, '#f3e6cc', g); C(50, 50, 42, '#fbf3df', g); };
export const AVATARS = {
  snowman: g => { disc(g); C(50, 66, 22, '#fffdf8', g); C(50, 40, 16, '#fffdf8', g); P('M32 30H68V26H62V10H38V26H32Z', '#3b2f2b', g); P('M38 24H62V28H38Z', '#b5443c', g); C(44, 38, 2.2, '#3b2f2b', g); C(56, 38, 2.2, '#3b2f2b', g); P('M50 42L64 46 50 47Z', '#e08a3a', g); P('M34 54C44 59 56 59 66 54L66 60C56 64 44 64 34 60Z', '#b5443c', g); P('M58 58L62 74 56 74Z', '#b5443c', g); },
  // (the reindeer: antlers growing from the top of the head, ears angled out, a cream muzzle and a big red nose)
  reindeer: g => {
    disc(g);
    P('M41 34C37 26 31 20 27 11M34 25C30 24 26 22 22 21M30 18C31 14 33 11 35 8M59 34C63 26 69 20 73 11M66 25C70 24 74 22 78 21M70 18C69 14 67 11 65 8', 'none', g, { stroke: '#8a6248', 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    for (const [x, turn] of [[29, -25], [71, 25]]) { E(x, 43, 9.5, 4.6, '#b07a52', g, { transform: `rotate(${turn} ${x} 43)` }); E(x, 43, 5.4, 2.2, '#e8c9a4', g, { transform: `rotate(${turn} ${x} 43)` }); }
    P('M50 28C64 28 70 40 69 52C68 64 62 76 50 78C38 76 32 64 31 52C30 40 36 28 50 28Z', '#b07a52', g);
    P('M44 31Q50 24 56 31Q50 34 44 31Z', '#8a6248', g);
    E(50, 66, 12.5, 10, '#e8c9a4', g);
    for (const x of [43, 57]) { C(x, 48, 2.8, '#2e2420', g); C(x + 1, 47, .9, '#fffaf0', g); }
    C(37, 57, 3.2, '#e6998a', g, { opacity: .6 }); C(63, 57, 3.2, '#e6998a', g, { opacity: .6 });
    C(50, 60, 6, '#c8423b', g); C(48, 58, 1.8, '#f2a08f', g);
    P('M46 70Q50 73 54 70', 'none', g, { stroke: '#8a6248', 'stroke-width': 2, 'stroke-linecap': 'round' });
  },
  gingerbread: g => { disc(g); C(50, 46, 24, '#b9783f', g); P('M38 56C44 62 56 62 62 56', 'none', g, { stroke: '#fffaf0', 'stroke-width': 3, 'stroke-linecap': 'round' }); C(42, 42, 3, '#3b2a20', g); C(58, 42, 3, '#3b2a20', g); C(38, 52, 3.5, '#d77a6e', g); C(62, 52, 3.5, '#d77a6e', g); P('M30 30C40 26 60 26 70 30', 'none', g, { stroke: '#fffaf0', 'stroke-width': 2.5, 'stroke-dasharray': '4 4', 'stroke-linecap': 'round' }); P('M44 76L50 70 56 76 50 82Z', '#b5443c', g); },
  elf: g => { disc(g); P('M24 46L14 40 26 54Z M76 46L86 40 74 54Z', '#f0c8a0', g); E(50, 54, 22, 22, '#f3cfa8', g); P('M26 44C30 18 56 6 78 4 70 14 74 30 74 44Z', '#4f7d68', g); P('M26 42H74V48H26Z', '#b5443c', g); C(80, 6, 5, '#e0b04f', g); C(42, 54, 2.6, '#2e2420', g); C(58, 54, 2.6, '#2e2420', g); P('M42 64C46 68 54 68 58 64', 'none', g, { stroke: '#a0503e', 'stroke-width': 2.5, 'stroke-linecap': 'round' }); C(37, 60, 3.5, '#e6998a', g); C(63, 60, 3.5, '#e6998a', g); },
  penguin: g => { disc(g); E(50, 54, 25, 30, '#33414f', g); E(50, 60, 16, 22, '#fffdf8', g); C(43, 42, 2.6, '#fffdf8', g); C(57, 42, 2.6, '#fffdf8', g); C(43, 42, 1.4, '#1d2228', g); C(57, 42, 1.4, '#1d2228', g); P('M45 48L55 48 50 55Z', '#e8a03a', g); P('M30 26C38 16 62 16 70 26L66 30H34Z', '#b5443c', g); C(50, 16, 4.5, '#fffdf8', g); },
  // (Santa: a red hat drooping to one side with its white brim and bobble, white brows, rosy cheeks, a round nose, a
  // curled moustache and a full white beard round the bottom of his face)
  santa: g => { disc(g); santaFace(g); },
};
export const AVATAR_NAMES = { snowman: '雪人', reindeer: '麋鹿', gingerbread: '薑餅人', elf: '小精靈', penguin: '企鵝', santa: '聖誕老人' };

// ——— the six pages' icons for the phone's menu ———
export const ICONS = {
  Home: g => { P('M20 50L60 18 100 50V82H20Z', '#e4d0b0', g); P('M12 52L60 12 108 52 100 56 60 22 20 56Z', '#a8564c', g); P('M14 50C30 44 40 46 60 16 80 46 92 44 106 50L104 46C92 40 80 40 60 12 40 40 28 40 16 46Z', '#fbf8f1', g); P('M52 62H68V82H52Z', '#8a6248', g); P('M30 60H44V72H30Z M76 60H90V72H76Z', '#f3d48a', g); },
  Intro: g => { P('M60 24C46 16 26 16 12 22V76C26 70 46 70 60 78Z', '#fbf3df', g); P('M60 24C74 16 94 16 108 22V76C94 70 74 70 60 78Z', '#f6ead2', g); P('M60 24V78', 'none', g, { stroke: '#b08a5a', 'stroke-width': 2 }); P('M22 36C32 32 42 32 50 36M22 46C32 42 42 42 50 46M70 36C78 32 88 32 98 36', 'none', g, { stroke: '#c9b38c', 'stroke-width': 2.4, 'stroke-linecap': 'round' }); pine(g, 84, 66, 24); star(g, 30, 60, 7); },
  Game: g => { C(60, 42, 30, 'none', g, { stroke: '#b08a5a', 'stroke-width': 4 }); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; P(`M60 42L${60 + Math.cos(a) * 30} ${42 + Math.sin(a) * 30}`, 'none', g, { stroke: '#c9b38c', 'stroke-width': 2.5 }); shape('rect', { x: 60 + Math.cos(a) * 30 - 5, y: 42 + Math.sin(a) * 30 - 3, width: 10, height: 9, rx: 2, fill: ['#b5443c', '#e0b04f', '#4f7d68', '#7cb8ec'][i % 4] }, g); } P('M60 42L40 84H48L60 54 72 84H80Z', '#8a6248', g); C(60, 42, 5, '#e0b04f', g); },
  Wish: g => { P('M60 10L88 58H76L94 80H26L44 58H32Z', '#4f7d68', g); P('M54 80H66V88H54Z', '#8a6248', g); star(g, 60, 12, 8); P('M66 52H92V68H66Z', '#fbf3df', g, { transform: 'rotate(8 79 60)' }); P('M66 52L79 61 92 52', 'none', g, { stroke: '#c9a46a', 'stroke-width': 2, transform: 'rotate(8 79 60)' }); C(44, 46, 3.5, '#b5443c', g); C(70, 34, 3.5, '#e0b04f', g); C(50, 68, 3.5, '#7cb8ec', g); },
  Market: g => { P('M36 8H84Q90 8 90 14V84H30V14Q30 8 36 8Z', '#b5443c', g); P('M38 18H82V52H38Z', '#24403a', g); for (const [x, y, c] of [[48, 28, '#d9a66b'], [70, 28, '#fffdf8'], [48, 44, '#4f7d68'], [70, 44, '#c8423b']]) C(x, y, 6, c, g); P('M40 58H80V66H40Z', '#f3e3c2', g); P('M42 70H78V80H42Z', '#7a2b27', g); },
  Santa: g => { P('M18 52L60 20 102 52V84H18Z', '#f3e6cc', g); P('M10 54L60 14 110 54', 'none', g, { stroke: '#5b3d2e', 'stroke-width': 7, 'stroke-linejoin': 'round' }); P('M78 26V12H88V34Z', '#a8564c', g); C(85, 9, 3.6, '#fbf8f1', g, { opacity: .8 }); C(91, 5.5, 2.4, '#fbf8f1', g, { opacity: .6 }); P('M52 58H68V84H52Z', '#3f6653', g); P('M28 60H42V72H28Z M78 60H92V72H78Z', '#f3d48a', g); holly(g, 60, 40, .35); },
};

// ——— account card, menu panel, mailbox scene, letters ———
export const sheet = (fill = '#fffaf0') => g => P('M6 6C80 3 180 4 254 6 257 100 256 200 254 294 180 297 80 296 6 294 3 200 4 100 6 6Z', fill, g);
export function panelSheet(g) {
  P('M0 0H400V478C360 470 330 490 290 482 250 474 220 494 180 486 140 478 110 496 70 488 40 482 20 490 0 484Z', '#fbf3df', g);
  P('M0 0H400V22C360 30 330 16 290 26 250 34 220 18 180 28 140 36 110 20 70 30 40 36 20 24 0 30Z', '#fffdf8', g);
  holly(g, 30, 470, .7); star(g, 370, 466, 9);
}
export const tile = (fill, edge) => g => { P('M6 8C50 5 110 6 154 8 156 50 155 92 154 132 110 135 50 134 6 132 4 92 5 50 6 8Z', edge, g); P('M6 4C50 1 110 2 154 4 156 46 155 88 154 128 110 131 50 130 6 128 4 88 5 46 6 4Z', fill, g); };
// The phone's tab bar (src/components/TabBar): a cream strip with a softly torn top edge and a pencilled seam, and the red
// paper bookmark clipped over the page you are on.
// The phone's tab bar: one sheet of cream paper, its top edge straight across (nothing behind it shows through, so every
// page's foot runs straight into it), a fold of slightly darker cream along the top.
export function tabStrip(g) {
  P('M0 0H400V100H0Z', '#fffaf0', g);
  P('M0 1.5H400', 'none', g, { stroke: '#eadcc0', 'stroke-width': 2 });
}
export const tabMark = g => { P('M4 6Q4 2 8 2H32Q36 2 36 6V30L20 22L4 30Z', '#b5443c', g); P('M6 8H34', 'none', g, { stroke: '#d8726a', 'stroke-width': 1.6, 'stroke-linecap': 'round' }); };
// The post office stands in a wide snowy village: everything is drawn far past the picture's own box on both sides and
// above it, so on any screen the scene runs to the edges (the picture is fitted, not cropped) and its snow is the page's.
// Santa's sleigh and two reindeer, small, for the sky; and a letter with little wings
export function sleigh(g) {
  for (const x of [20, 64]) { E(x + 14, 30, 14, 8, '#b07a52', g); C(x + 30, 22, 6, '#b07a52', g); P(`M${x + 30} 16C${x + 28} 6 ${x + 34} 4 ${x + 36} 10M${x + 32} 16C${x + 36} 8 ${x + 42} 10 ${x + 40} 16`, 'none', g, { stroke: '#8a6248', 'stroke-width': 2, 'stroke-linecap': 'round' }); P(`M${x + 4} 36L${x} 46M${x + 22} 36L${x + 26} 46`, 'none', g, { stroke: '#8a6248', 'stroke-width': 3, 'stroke-linecap': 'round' }); }
  C(100, 22, 3, '#c8423b', g);
  P('M18 30C60 34 100 34 120 40', 'none', g, { stroke: '#c9a46a', 'stroke-width': 1.5 });
  P('M118 30H176Q184 30 180 44L176 52H122Q114 46 118 30Z', '#c0443b', g); P('M116 58H184Q192 58 190 52', 'none', g, { stroke: '#e0b04f', 'stroke-width': 3, 'stroke-linecap': 'round' });
  C(156, 22, 9, '#f3cfa8', g); P('M146 18C148 6 162 2 170 10L166 14Z', '#c0443b', g); C(170, 9, 3, '#fffdf8', g); P('M148 26C150 36 162 36 164 26Z', '#fffdf8', g); P('M140 30H172V38H140Z', '#c0443b', g);
  P('M174 28L186 20 190 30Z', '#8a6248', g);
}
export function wingedLetter(g) {
  P('M10 22C18 6 26 8 30 18Z', '#fffdf8', g); P('M50 18C54 8 62 6 70 22Z', '#fffdf8', g);
  P('M20 16H60V44H20Z', '#fbf3df', g); P('M20 16L40 32 60 16', 'none', g, { stroke: '#c9a46a', 'stroke-width': 2 }); C(40, 34, 4, '#b5443c', g);
}
export const flake = g => { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; P(`M20 20L${20 + Math.cos(a) * 16} ${20 + Math.sin(a) * 16}`, 'none', g, { stroke: '#cfe0ea', 'stroke-width': 3, 'stroke-linecap': 'round' }); } C(20, 20, 3.5, '#cfe0ea', g); };
export function kraftPass(g) { P('M8 10C120 6 240 6 352 10 356 70 356 130 352 190 240 194 120 194 8 190 4 130 4 70 8 10Z', '#d8b98d', g); P('M18 20C120 17 240 17 342 20 345 70 345 130 342 180 240 183 120 183 18 180 15 130 15 70 18 20Z', '#e6cca4', g); C(30, 100, 7, '#c9a87e', g); C(30, 100, 4.5, '#f1e4cc', g); }
export const ring = color => g => { C(60, 60, 54, 'none', g, { stroke: color, 'stroke-width': 4 }); C(60, 60, 44, 'none', g, { stroke: color, 'stroke-width': 2 }); for (const y of [36, 84]) P(`M14 ${y}C30 ${y - 5} 44 ${y + 5} 60 ${y}S90 ${y - 5} 106 ${y}`, 'none', g, { stroke: color, 'stroke-width': 2, opacity: .7 }); };
// The same postmark small enough for a drawer's label (docs/MAILBOX-DESIGN.md §3.1), 120 × 120: a thick ring of ink round an
// inked middle, so its colour still reads at 20-odd pixels.
export const inkMark = color => g => { C(60, 60, 46, 'none', g, { stroke: color, 'stroke-width': 13 }); C(60, 60, 22, color, g, { opacity: .85 }); };
// The letters in the reading view (Mailbox.jsx Reading), 300 wide and as tall as what is written on them: `rules` ruled
// lines 28 apart from y 70, a red margin at x 40 (the visitor's own letter); the same height in Santa's cream paper with
// holly at the top and his wax seal at the foot (his reply). The words are set on the lines in the page.
export const LETTER = { width: 300, first: 70, rule: 28, foot: 40 };
export const letterHeight = rules => LETTER.first + LETTER.rule * (rules - 1) + LETTER.foot;
const letterEdge = h => `M6 6C80 3 220 4 294 6 297 ${h * .33} 296 ${h * .66} 294 ${h - 6} 220 ${h - 3} 80 ${h - 4} 6 ${h - 6} 3 ${h * .66} 4 ${h * .33} 6 6Z`;
export const linedPaper = rules => g => {
  const h = letterHeight(rules);
  P(letterEdge(h), '#fffdf8', g);
  for (let i = 0; i < rules; i++) P(`M24 ${LETTER.first + i * LETTER.rule}H276`, 'none', g, { stroke: '#d6e2ec', 'stroke-width': 1.5 });
  P(`M40 20V${h - 14}`, 'none', g, { stroke: '#efb7ae', 'stroke-width': 1.5 });
};
export const replyPaper = rules => g => {
  const h = letterHeight(rules) + 24;
  P(letterEdge(h), '#fbf1da', g); holly(g, 262, 34, .55); star(g, 238, 22, 6);
  C(246, h - 40, 18, '#a8342f', g); C(246, h - 40, 12, '#c2453e', g); star(g, 246, h - 40, 7, '#7a2420');
};

// small icons for the account card's rows
export const SMALL = {
  mail: g => { P('M4 10H36V32H4Z', '#fbf3df', g, { stroke: '#b08a5a', 'stroke-width': 1.5 }); P('M4 10L20 23 36 10', 'none', g, { stroke: '#b5443c', 'stroke-width': 2 }); },
  face: g => { for (let i = 0; i < 6; i++) P(`M20 20L${20 + Math.cos(i * Math.PI / 3) * 15} ${20 + Math.sin(i * Math.PI / 3) * 15}`, 'none', g, { stroke: '#7cb8ec', 'stroke-width': 3, 'stroke-linecap': 'round' }); C(20, 20, 4, '#7cb8ec', g); },
  door: g => { P('M10 4H30V36H10Z', '#8a6248', g); C(25, 21, 2, '#e0b04f', g); holly(g, 20, 9, .18); },
  // a brass key (the way to the admin page, shown on an admin's own browser only)
  key: g => { C(13, 20, 8, '#e0b04f', g, { stroke: '#a8803a', 'stroke-width': 1.6 }); C(13, 20, 3, '#fbf3df', g); P('M20 18H35V22H32V27H29V22H26V25H23V22H20Z', '#e0b04f', g, { stroke: '#a8803a', 'stroke-width': 1.2, 'stroke-linejoin': 'round' }); },
  google: g => { C(20, 20, 15, '#fffdf8', g, { stroke: '#d8c8a8', 'stroke-width': 1.5 }); P('M27 18H20V23H24.5C23.6 25.5 22 27 20 27 16 27 13 23.9 13 20S16 13 20 13C21.8 13 23.3 13.6 24.4 14.6L27.6 11.4C25.6 9.6 23 8.5 20 8.5 13.6 8.5 8.5 13.6 8.5 20S13.6 31.5 20 31.5C26 31.5 31 27 31 20 31 19.3 30.9 18.6 30.8 18Z', '#b5443c', g); },
};

// ——— inside the post office (the mailbox, docs/MAILBOX.md) ———
// The back wall, 1600 × 900 (shown cropped to fit): striped cream paper under a dark beam, a string of bulbs along it,
// a picture rail, and wood panelling low down behind the counter. A stacked mailbox (a phone, an upright tablet) shows the
// same three bands as pieces of their own, each lined up with what hangs on it (docs/MAILBOX-DESIGN.md §4.2).
export function postWall(g) {
  postStripes(g); postBeam(g);
  postPanels(shape('g', { transform: 'translate(0 552)' }, g));
}
// the cream paper with its stripes, 1600 × 900
export function postStripes(g) {
  P('M0 0H1600V900H0Z', '#f1e3c6', g);
  for (let x = 0; x < 1600; x += 48) P(`M${x} 0H${x + 22}V900H${x}Z`, '#ead8b6', g, { opacity: .7 });
}
// the beam along the ceiling and the cord the bulbs hang on, 1600 × 160 (the bulbs are postBulbs, drawn over it)
export function postBeam(g) {
  P('M0 0H1600V64H0Z', '#7a5238', g); P('M0 60H1600V72H0Z', '#5e3d2c', g);
  P('M0 84Q200 132 400 88T800 88T1200 88T1600 84', 'none', g, { stroke: '#4f3627', 'stroke-width': 2.4 });
}
// the panelling under the picture rail, 1600 × 348
export function postPanels(g) {
  P('M0 8H1600V348H0Z', '#b98a5a', g); P('M0 0H1600V14H0Z', '#8a6248', g);
  for (let x = 30; x < 1600; x += 170) P(`M${x} 48H${x + 140}V328H${x}Z`, 'none', g, { stroke: '#8f6342', 'stroke-width': 4, 'stroke-opacity': .6 });
}
// The bulbs on the beam's cord (their own layer, lit in turn), each right on the cord.
export function postBulbs(g) {
  const at = x => { const k = Math.floor(x / 400), t = (x - k * 400) / 400, mid = k % 2 ? 44 : 132; return (1 - t) ** 2 * 86 + 2 * (1 - t) * t * mid + t * t * 86; };
  for (let x = 50; x < 1600; x += 100) { const y = at(x); C(x, y + 12, 15, '#ffd98a', g, { opacity: .22 }); P(`M${x - 3} ${y - 1}h6v6h-6Z`, '#3e3640', g); E(x, y + 12, 6, 8.5, ['#ffe4a3', '#f2a08f', '#bfe3d2'][Math.round(x / 100) % 3], g); }
}
// The window onto the village, 300 × 384, in two pictures with the glass's own life between them (the sleigh, the snow;
// Mailbox.jsx): behind, the view through the glass (a pale sky, the village and its firs, snow); in front, the arched
// wooden frame, its cross of glazing bars, the sill with snow on it and holly at the top, so what flies past goes behind
// the frame and never over it.
const GLASS = 'M38 362V152A112 112 0 0 1 262 152V362Z';
export function postWindowView(g) {
  P(GLASS, '#dcebf1', g);
  for (const [y, c, o] of [[118, '#bfe3d2', .8], [138, '#c9def0', .7]]) P(`M38 ${y}C100 ${y - 20} 180 ${y + 16} 262 ${y - 6}V${y + 12}C180 ${y + 30} 100 ${y} 38 ${y + 16}Z`, c, g, { opacity: o });
  P('M38 290C90 262 150 280 200 266S250 260 262 268V362H38Z', '#c9dce5', g);
  for (const [x, w, h, roof] of [[70, 50, 40, '#a8564c'], [176, 58, 46, '#4f7d68']]) {
    P(`M${x} 318V${318 - h}H${x + w}V318Z`, '#ecdcc0', g); P(`M${x - 6} ${318 - h + 2}L${x + w / 2} ${318 - h - 22} ${x + w + 6} ${318 - h + 2}Z`, roof, g);
    P(`M${x + w / 2 - 6} ${318 - h + 14}H${x + w / 2 + 6}V${318 - h + 26}H${x + w / 2 - 6}Z`, '#f3d48a', g);
  }
  for (const [x, h, v] of [[56, 60, 0], [150, 74, 1], [244, 56, 2]]) snowyFir(g, x, 322, h, v);
  P('M38 314C100 304 180 318 262 308V362H38Z', '#fbf8f1', g);
}
export function postWindowFrame(g) {
  P(`M20 380V150A130 130 0 0 1 280 150V380Z${GLASS}`, '#8a6248', g, { 'fill-rule': 'evenodd' });
  P('M150 40V362M38 230H262', 'none', g, { stroke: '#8a6248', 'stroke-width': 9 });
  P('M8 360H292V384H8Z', '#a8774d', g); P('M8 356C60 346 120 352 150 348S250 350 292 356V364H8Z', '#fbf8f1', g);
  holly(g, 150, 34, .5);
}
// The pigeonhole cabinet's body (stretched to fit as many rows as there are letters): a wooden case, darker inside, a
// crown along its top.
export function cabinetBody(g) {
  P('M0 20H600V400H0Z', '#8a6248', g); P('M14 34H586V392H14Z', '#5e3d2c', g);
  P('M-10 0H610V26H-10Z', '#a8774d', g); P('M-10 22H610V30H-10Z', '#7a5238', g);
}
// One drawer of the letter cabinet, 100 × 72 (docs/MAILBOX-DESIGN.md §3.1): a card-catalogue drawer front, its edges lit
// from the upper left (the top and left bevels pale, the bottom and right dark), a raised panel, a brass frame holding a
// cream label card (the date is written on it in the page), and a brass cup handle under it with a screw at each end.
export function drawer(g) {
  P('M2 2H98V70H2Z', '#7d583f', g);
  P('M2 2H98L94 6H6Z', '#b58a60', g); P('M2 2L6 6V66L2 70Z', '#a47a57', g);
  P('M98 2L94 6V66L98 70Z', '#6e4b34', g); P('M6 66H94L98 70H2Z', '#5f402c', g);
  P('M6 6H94V66H6Z', '#9a6e4e', g);
  P('M12 11H88V61H12Z', '#a47a57', g); P('M12 11H88V14H12Z', '#b58a60', g); P('M12 58H88V61H12Z', '#8a6247', g);
  P('M24 15H76V36H24Z', '#a8782a', g); P('M25 15H75V34H25Z', '#d9a441', g); P('M28 18H72V32H28Z', '#fbf3df', g); P('M28 30H72V32H28Z', '#e9dcc0', g);
  P('M35 43H65C65 51 58 56 50 56 42 56 35 51 35 43Z', '#a8782a', g); P('M35 42H65C65 50 58 54 50 54 42 54 35 50 35 42Z', '#d9a441', g);
  P('M39 43H61C60 48 56 51 50 51 44 51 40 48 39 43Z', '#5f402c', g, { opacity: .5 }); P('M35 42H65V44H35Z', '#f0d68a', g);
  C(31, 43, 2, '#a8782a', g); C(69, 43, 2, '#a8782a', g); C(30.6, 42.6, .8, '#f0d68a', g); C(68.6, 42.6, .8, '#f0d68a', g);
}
// The gold postbox standing on the counter, 120 × 150 (docs/MAILBOX-DESIGN.md §3.3): a domed cap (its sign stands in it), a
// round-topped body in three shades of brass (lit down its left side), the letter slot with a lip over it, a plate with
// an envelope stamped on it, a little door with its knob, and a foot.
export function goldPostbox(g) {
  P('M18 140H102L106 148H14Z', '#a8782a', g);
  P('M26 54C26 34 42 22 60 22 78 22 94 34 94 54V141H26Z', '#d9a441', g);
  P('M30 62H40V136H30Z', '#f0d68a', g, { opacity: .75 }); P('M82 62H94V141H82Z', '#a8782a', g, { opacity: .6 });
  P('M20 56C20 30 38 12 60 12 82 12 100 30 100 56Z', '#c9932f', g); P('M30 44C32 30 44 20 58 19', 'none', g, { stroke: '#f0d68a', 'stroke-width': 3, 'stroke-linecap': 'round', opacity: .8 });
  P('M17 54H103V62H17Z', '#a8782a', g); P('M17 54H103V56H17Z', '#e0b757', g);
  P('M36 72H84V76H36Z', '#a8782a', g); P('M38 76H82V83H38Z', '#4a3222', g); P('M38 76H82V78H38Z', '#2e2018', g, { opacity: .6 });
  P('M34 90H86V110H34Z', '#c9932f', g); P('M34 108H86V110H34Z', '#a8782a', g);
  P('M46 94H74V106H46Z', '#a8782a', g); P('M46 94L60 102 74 94', 'none', g, { stroke: '#f0d68a', 'stroke-width': 1.6, 'stroke-linejoin': 'round' });
  P('M44 116H76V136H44Z', '#c9932f', g); P('M44 116H76V118H44Z', '#e0b757', g); C(70, 126, 2.4, '#f0d68a', g); C(70, 126.6, 1.2, '#a8782a', g);
}
// A letter standing in a pigeonhole, 100 × 80: an airmail envelope, upright, its top edge and stamp showing.
export function slotLetter(g) {
  P('M8 8C40 6 60 6 92 8 94 40 94 60 92 78H8C6 60 6 40 8 8Z', '#fbf3df', g);
  for (let x = 10; x < 90; x += 12) P(`M${x} 9h6v4h-6Z`, x % 24 < 12 ? '#b5443c' : '#4f6f9a', g, { opacity: .75 });
  P('M68 18H86V38H68Z', '#fffdf6', g); P('M70 20H84V36H70Z', '#dcebdf', g);
  P('M14 30H54M14 40H46', 'none', g, { stroke: '#c9b48e', 'stroke-width': 2.5, 'stroke-linecap': 'round' });
}
// The counter along the front, 1600 × 320 (shown cropped to fit): a polished top with a lip, and a panelled front.
export function counterArt(g) {
  P('M0 0H1600V52H0Z', '#c99a68', g); P('M0 3H1600', 'none', g, { stroke: '#e6c799', 'stroke-width': 4 });
  for (let y = 16; y < 48; y += 14) P(`M0 ${y}H1600`, 'none', g, { stroke: '#b98a5a', 'stroke-width': 2, 'stroke-opacity': .55 });
  P('M0 50H1600V66H0Z', '#a8774d', g); P('M0 66H1600V320H0Z', '#5b7f6c', g);
  P('M0 76H1600V84H0Z', '#f1e3c6', g, { opacity: .85 });
  for (let x = 40; x < 1600; x += 220) P(`M${x} 104H${x + 180}V300H${x}Z`, 'none', g, { stroke: '#f1e3c6', 'stroke-width': 3, 'stroke-opacity': .55 });
  P('M0 66H1600V74H0Z', '#3f6653', g, { opacity: .5 });
}
// The bell on the counter, 80 × 70.
export function counterBell(g) {
  E(40, 62, 36, 7, '#6b4430', g); P('M8 58Q8 22 40 20Q72 22 72 58Z', '#d6a644', g); P('M16 50Q20 30 38 26', 'none', g, { stroke: '#f3d48a', 'stroke-width': 4, 'stroke-linecap': 'round' });
  P('M36 10H44V20H36Z', '#8a6248', g); C(40, 9, 6, '#b5843a', g);
}
// The elf behind the counter, 160 × 200 (the counter hides it from the waist down): green coat and hat, holding up a
// letter.
export function clerkElf(g) {
  P('M30 200L40 112Q80 96 120 112L130 200Z', '#4f7d68', g); P('M68 112L80 150 92 112Z', '#fbf3df', g);
  // (his left arm hangs at his side, the hand on the counter's edge; his right holds up a letter)
  P('M42 116L24 172 36 178 52 134Z', '#4f7d68', g); P('M22 170Q30 166 38 174L34 180Q28 178 22 176Z', '#fbf3df', g); C(30, 183, 7, '#f3cfa8', g);
  C(80, 80, 30, '#f3cfa8', g); C(70, 80, 3, '#2e2420', g); C(90, 80, 3, '#2e2420', g); P('M72 92Q80 98 88 92', 'none', g, { stroke: '#a8564c', 'stroke-width': 2.5, 'stroke-linecap': 'round' });
  C(62, 90, 5, '#efb7ae', g, { opacity: .7 }); C(98, 90, 5, '#efb7ae', g, { opacity: .7 });
  P('M46 72C50 36 88 18 124 14 112 30 116 52 114 72Z', '#4f7d68', g); P('M44 66H116V78H44Z', '#fbf3df', g); C(126, 14, 7, '#e0b04f', g);
  P('M120 120L148 96 154 106 128 132Z', '#4f7d68', g); P('M124 70L152 64 156 90 128 96Z', '#fbf3df', g); P('M124 70L140 82 152 64', 'none', g, { stroke: '#c9a46a', 'stroke-width': 2 }); C(140, 84, 3.5, '#b5443c', g);
  // (the hand that holds it, over its lower corner: since the letter moved in to stay inside the picture, the arm stopped
  // short of it and the letter seemed to float)
  P('M141 101Q148 95 156 101L153 108Q147 104 140 107Z', '#fbf3df', g); C(149, 95, 7, '#f3cfa8', g); C(146, 92, 2.2, '#f9dcbc', g, { opacity: .8 });
}

// The cork board on the right wall, 300 × 380: a wooden frame round speckled cork, a sprig of holly on its corner.
export function corkBoard(g) {
  P('M0 0H300V380H0Z', '#8a6248', g); P('M14 14H286V366H14Z', '#c9a06b', g);
  let seed = 7; const rand = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 260; i++) C(18 + rand() * 264, 18 + rand() * 344, .8 + rand() * 1.6, rand() < .5 ? '#b58a55' : '#dcb784', g, { opacity: .8 });
  P('M14 14H286V22H14Z', '#7a5238', g, { opacity: .35 });
}
// The sprig of holly on the cork board's top right corner, 60 × 44: its own picture, so it keeps its shape however tall
// the board is (drawn on the board, it was squashed once the board held only the pass).
export function corkHolly(g) { holly(g, 30, 22, .45); }
// A push pin, 24 × 24, red or green.
export const pushPin = fill => g => { C(12, 14, 9, '#3a261b', g, { opacity: .25 }); C(12, 11, 9, fill, g); C(9, 8, 3, '#fffaf0', g, { opacity: .6 }); };
// The ink pad and the postmark stamp beside it, 140 × 70.
export function stampPad(g) {
  P('M6 40H84V64H6Z', '#7a5238', g); P('M10 36H80V58H10Z', '#a8564c', g); P('M14 40H76V54H14Z', '#8f3530', g);
  P('M104 62H132V68H104Z', '#5e3d2c', g, { opacity: .4 }); P('M104 44H132V62H104Z', '#8a6248', g);
  P('M110 14Q110 6 118 6Q126 6 126 14V44H110Z', '#b98a5a', g); C(118, 10, 8, '#c99a68', g);
}
// A little bundle of letters tied with twine, 130 × 70.
export function letterBundle(g) {
  P('M10 34L112 26 116 60 14 66Z', '#f6ead2', g); P('M6 24H110V58H6Z', '#fbf3df', g); P('M4 16L104 20 102 50 2 46Z', '#fffaf0', g);
  P('M4 16L53 36 104 20', 'none', g, { stroke: '#e2d0ac', 'stroke-width': 2 });
  P('M56 12V66M2 38H114', 'none', g, { stroke: '#b08a5a', 'stroke-width': 3 }); P('M56 38C46 28 44 22 52 24 56 26 56 34 56 38 56 34 58 24 64 24 70 26 64 32 56 38Z', '#b08a5a', g);
  P('M84 24H98V38H84Z', '#dcebdf', g);
}
// The little lamp that lights beside a pigeonhole's number when a reply waits there unread, 24 × 24.
export function lampDot(g) { C(12, 12, 11, '#ffd98a', g, { opacity: .35 }); C(12, 12, 6, '#f4c668', g); C(10, 10, 2.2, '#fffaf0', g, { opacity: .8 }); }
// The name plate on the cabinet's crown, 360 × 64: cream in a brown frame.
export function namePlate(g) { P('M6 6H354V58H6Z', '#6f4e3a', g); P('M14 13H346V51H14Z', '#f6ead2', g); }
// The mailbox's title board, hung indoors from the beam (the market's sign, without its snow): a cream board in a wooden
// frame, the two brass rings its cords hang from, holly at its lower left and a sealed letter tucked in at its lower right.
// 500 by 220, drawn a little past that (POST_SIGN_VIEW takes all of it in).
export const POST_SIGN_VIEW = [-40, -24, 580, 290];
export function postSign(g) {
  for (const x of [100, 400]) { C(x, -4, 11, 'none', g, { stroke: '#b5843a', 'stroke-width': 5 }); C(x, -4, 11, 'none', g, { stroke: '#e0b04f', 'stroke-width': 2 }); }
  P('M14 6H486Q500 6 500 20V200Q500 214 486 214H14Q0 214 0 200V20Q0 6 14 6Z', '#6f4e3a', g);
  P('M14 20H486V200H14Z', '#f6ead2', g); P('M26 32H474V188H26Z', 'none', g, { stroke: '#d9b36a', 'stroke-width': 3 });
  holly(g, 30, 202, 1.5); holly(g, 68, 212, 1.1);
  const letter = shape('g', { transform: 'translate(452 196) rotate(-14)' }, g);
  P('M-46 -30H46V30H-46Z', '#fbf3df', letter); P('M-46 -30L0 4 46 -30', 'none', letter, { stroke: '#c9a46a', 'stroke-width': 3 });
  for (let x = -42; x < 42; x += 14) P(`M${x} 24h8v4h-8Z`, x % 28 ? '#4f6f9a' : '#b5443c', letter, { opacity: .7 });
  C(0, 6, 10, '#a8342f', letter); C(0, 6, 6.5, '#c2453e', letter);
}
// A button of paper, 200 × 64 (the mailbox's buttons: the user wanted them paper-cut like the rest): a hand-cut slip on a
// darker one a little below it, a cap of snow on its top left. No stitching.
export const paperButton = (fill, edge) => g => {
  const body = 'M14 8C60 5 140 5 186 8 194 9 197 14 196 22 195 30 195 36 196 44 197 52 193 56 186 57 140 60 60 60 14 57 6 56 3 52 4 44 5 36 5 30 4 22 3 14 6 9 14 8Z';
  P(body, edge, g, { transform: 'translate(0 4)' }); P(body, fill, g);
  P('M9 12C28 3 58 3 82 8 78 14 69 15 63 11 57 17 46 17 41 12 33 17 19 17 9 12Z', '#fbf8f1', g);
};
// The little sign standing on top of the gold postbox, 150 × 84 (the user: put it above the box, a little smaller): a
// paper tag with rounded corners on a short brass stick pushed into the top of the dome (no holly there: the user).
export function postboxSign(g) {
  P('M72 50H78V84H72Z', '#a8782a', g); P('M72 50H74V84H72Z', '#f0d68a', g, { opacity: .7 });
  P('M12 6C50 3 100 3 138 6 145 7 147 11 147 18V40C147 47 144 51 137 52 100 55 50 55 13 52 6 51 3 47 3 40V18C3 11 6 7 12 6Z', '#f6ead2', g);
  C(16, 29, 3.4, '#d9c3a0', g);
}
// A speech bubble of paper, 260 × 120, its tail at the lower left.
export function speechBubble(g) { P('M18 8C90 4 170 4 242 8 252 9 256 16 256 26V74C256 84 250 90 240 90H70L36 116 44 90H20C10 90 4 84 4 74V26C4 14 8 9 18 8Z', '#fffaf0', g); }
