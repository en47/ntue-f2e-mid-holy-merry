// The North Pole's paper pieces (docs/MAILBOX.md): the six avatars a visitor can choose, the six pages' icons for the
// phone's menu, the account card's small icons, and the mailbox's North Pole post office in its snowy village, the pass,
// the envelopes with their postmarks, the letters, and the empty mailbox. Each is a drawing for paperLayer (paper-art.js),
// cut once into a picture like every other piece of paper on the site.
import { holly, pine, shape } from './paper-art.js';
import { star, cloud, snowyFir } from './paper-props.js';

const P = (d, fill, g, extra = {}) => shape('path', { d, fill, ...extra }, g);
const C = (cx, cy, r, fill, g, extra = {}) => shape('circle', { cx, cy, r, fill, ...extra }, g);
const E = (cx, cy, rx, ry, fill, g, extra = {}) => shape('ellipse', { cx, cy, rx, ry, fill, ...extra }, g);
export const PAPER = { paper: { scale: .5, grain: .45, shadow: .25 }, eager: true };
export const SOFT = { paper: { scale: .7, grain: .4, shadow: .2 }, eager: true };

// ——— the six avatars (on a cream paper disc) ———
const disc = g => { C(50, 50, 47, '#f3e6cc', g); C(50, 50, 42, '#fbf3df', g); };
export const AVATARS = {
  snowman: g => { disc(g); C(50, 66, 22, '#fffdf8', g); C(50, 40, 16, '#fffdf8', g); P('M32 30H68V26H62V10H38V26H32Z', '#3b2f2b', g); P('M38 24H62V28H38Z', '#b5443c', g); C(44, 38, 2.2, '#3b2f2b', g); C(56, 38, 2.2, '#3b2f2b', g); P('M50 42L64 46 50 47Z', '#e08a3a', g); P('M34 54C44 59 56 59 66 54L66 60C56 64 44 64 34 60Z', '#b5443c', g); P('M58 58L62 74 56 74Z', '#b5443c', g); },
  reindeer: g => { disc(g); P('M30 20C24 10 30 4 34 10M34 14C26 8 22 18 28 22M70 20C76 10 70 4 66 10M66 14C74 8 78 18 72 22', 'none', g, { stroke: '#8a6248', 'stroke-width': 4, 'stroke-linecap': 'round' }); E(50, 52, 20, 24, '#b07a52', g); E(50, 66, 12, 9, '#e8c9a4', g); E(30, 38, 7, 4, '#b07a52', g, { transform: 'rotate(-30 30 38)' }); E(70, 38, 7, 4, '#b07a52', g, { transform: 'rotate(30 70 38)' }); C(43, 48, 2.6, '#2e2420', g); C(57, 48, 2.6, '#2e2420', g); C(50, 62, 5, '#c8423b', g); },
  gingerbread: g => { disc(g); C(50, 46, 24, '#b9783f', g); P('M38 56C44 62 56 62 62 56', 'none', g, { stroke: '#fffaf0', 'stroke-width': 3, 'stroke-linecap': 'round' }); C(42, 42, 3, '#3b2a20', g); C(58, 42, 3, '#3b2a20', g); C(38, 52, 3.5, '#d77a6e', g); C(62, 52, 3.5, '#d77a6e', g); P('M30 30C40 26 60 26 70 30', 'none', g, { stroke: '#fffaf0', 'stroke-width': 2.5, 'stroke-dasharray': '4 4', 'stroke-linecap': 'round' }); P('M44 76L50 70 56 76 50 82Z', '#b5443c', g); },
  elf: g => { disc(g); P('M24 46L14 40 26 54Z M76 46L86 40 74 54Z', '#f0c8a0', g); E(50, 54, 22, 22, '#f3cfa8', g); P('M26 44C30 18 56 6 78 4 70 14 74 30 74 44Z', '#4f7d68', g); P('M26 42H74V48H26Z', '#b5443c', g); C(80, 6, 5, '#e0b04f', g); C(42, 54, 2.6, '#2e2420', g); C(58, 54, 2.6, '#2e2420', g); P('M42 64C46 68 54 68 58 64', 'none', g, { stroke: '#a0503e', 'stroke-width': 2.5, 'stroke-linecap': 'round' }); C(37, 60, 3.5, '#e6998a', g); C(63, 60, 3.5, '#e6998a', g); },
  penguin: g => { disc(g); E(50, 54, 25, 30, '#33414f', g); E(50, 60, 16, 22, '#fffdf8', g); C(43, 42, 2.6, '#fffdf8', g); C(57, 42, 2.6, '#fffdf8', g); C(43, 42, 1.4, '#1d2228', g); C(57, 42, 1.4, '#1d2228', g); P('M45 48L55 48 50 55Z', '#e8a03a', g); P('M30 26C38 16 62 16 70 26L66 30H34Z', '#b5443c', g); C(50, 16, 4.5, '#fffdf8', g); },
  santa: g => { disc(g); E(50, 52, 19, 18, '#f3cfa8', g); P('M28 58C30 82 70 82 72 58 64 66 36 66 28 58Z', '#fffdf8', g); P('M30 40C34 18 60 10 76 22L70 26C64 20 50 24 46 30Z', '#c0443b', g); P('M28 40H72V46H28Z', '#fffdf8', g); C(78, 22, 5, '#fffdf8', g); C(43, 50, 2.4, '#2e2420', g); C(57, 50, 2.4, '#2e2420', g); E(50, 57, 4, 3, '#d77a6e', g); P('M40 62C46 58 54 58 60 62 54 64 46 64 40 62Z', '#fffdf8', g); },
};
export const AVATAR_NAMES = { snowman: '雪人', reindeer: '麋鹿', gingerbread: '薑餅人', elf: '小精靈', penguin: '企鵝', santa: '聖誕老人' };

// ——— the six pages' icons for the phone's menu ———
export const ICONS = {
  Home: g => { P('M20 50L60 18 100 50V82H20Z', '#e4d0b0', g); P('M12 52L60 12 108 52 100 56 60 22 20 56Z', '#a8564c', g); P('M14 50C30 44 40 46 60 16 80 46 92 44 106 50L104 46C92 40 80 40 60 12 40 40 28 40 16 46Z', '#fbf8f1', g); P('M52 62H68V82H52Z', '#8a6248', g); P('M30 60H44V72H30Z M76 60H90V72H76Z', '#f3d48a', g); },
  Intro: g => { P('M60 24C46 16 26 16 12 22V76C26 70 46 70 60 78Z', '#fbf3df', g); P('M60 24C74 16 94 16 108 22V76C94 70 74 70 60 78Z', '#f6ead2', g); P('M60 24V78', 'none', g, { stroke: '#b08a5a', 'stroke-width': 2 }); P('M22 36C32 32 42 32 50 36M22 46C32 42 42 42 50 46M70 36C78 32 88 32 98 36', 'none', g, { stroke: '#c9b38c', 'stroke-width': 2.4, 'stroke-linecap': 'round' }); pine(g, 84, 66, 24); star(g, 30, 60, 7); },
  Game: g => { C(60, 42, 30, 'none', g, { stroke: '#b08a5a', 'stroke-width': 4 }); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; P(`M60 42L${60 + Math.cos(a) * 30} ${42 + Math.sin(a) * 30}`, 'none', g, { stroke: '#c9b38c', 'stroke-width': 2.5 }); shape('rect', { x: 60 + Math.cos(a) * 30 - 5, y: 42 + Math.sin(a) * 30 - 3, width: 10, height: 9, rx: 2, fill: ['#b5443c', '#e0b04f', '#4f7d68', '#7cb8ec'][i % 4] }, g); } P('M60 42L40 84H48L60 54 72 84H80Z', '#8a6248', g); C(60, 42, 5, '#e0b04f', g); },
  Wish: g => { P('M60 10L88 58H76L94 80H26L44 58H32Z', '#4f7d68', g); P('M54 80H66V88H54Z', '#8a6248', g); star(g, 60, 12, 8); P('M66 52H92V68H66Z', '#fbf3df', g, { transform: 'rotate(8 79 60)' }); P('M66 52L79 61 92 52', 'none', g, { stroke: '#c9a46a', 'stroke-width': 2, transform: 'rotate(8 79 60)' }); C(44, 46, 3.5, '#b5443c', g); C(70, 34, 3.5, '#e0b04f', g); C(50, 68, 3.5, '#7cb8ec', g); },
  Vending: g => { P('M36 8H84Q90 8 90 14V84H30V14Q30 8 36 8Z', '#b5443c', g); P('M38 18H82V52H38Z', '#24403a', g); for (const [x, y, c] of [[48, 28, '#d9a66b'], [70, 28, '#fffdf8'], [48, 44, '#4f7d68'], [70, 44, '#c8423b']]) C(x, y, 6, c, g); P('M40 58H80V66H40Z', '#f3e3c2', g); P('M42 70H78V80H42Z', '#7a2b27', g); },
  Santa: g => { P('M18 52L60 20 102 52V84H18Z', '#f3e6cc', g); P('M10 54L60 14 110 54', 'none', g, { stroke: '#5b3d2e', 'stroke-width': 7, 'stroke-linejoin': 'round' }); P('M78 26V12H88V34Z', '#a8564c', g); C(85, 9, 3.6, '#fbf8f1', g, { opacity: .8 }); C(91, 5.5, 2.4, '#fbf8f1', g, { opacity: .6 }); P('M52 58H68V84H52Z', '#3f6653', g); P('M28 60H42V72H28Z M78 60H92V72H78Z', '#f3d48a', g); holly(g, 60, 40, .35); },
};

// ——— account card, menu panel, mailbox scene, envelope parts ———
export const sheet = (fill = '#fffaf0') => g => P('M6 6C80 3 180 4 254 6 257 100 256 200 254 294 180 297 80 296 6 294 3 200 4 100 6 6Z', fill, g);
export function panelSheet(g) {
  P('M0 0H400V478C360 470 330 490 290 482 250 474 220 494 180 486 140 478 110 496 70 488 40 482 20 490 0 484Z', '#fbf3df', g);
  P('M0 0H400V22C360 30 330 16 290 26 250 34 220 18 180 28 140 36 110 20 70 30 40 36 20 24 0 30Z', '#fffdf8', g);
  holly(g, 30, 470, .7); star(g, 370, 466, 9);
}
export const tile = (fill, edge) => g => { P('M6 8C50 5 110 6 154 8 156 50 155 92 154 132 110 135 50 134 6 132 4 92 5 50 6 8Z', edge, g); P('M6 4C50 1 110 2 154 4 156 46 155 88 154 128 110 131 50 130 6 128 4 88 5 46 6 4Z', fill, g); };
// The phone's tab bar (src/components/TabBar): a cream strip with a softly torn top edge and a pencilled seam, and the red
// paper bookmark clipped over the page you are on.
export function tabStrip(g) {
  let d = 'M0 14'; for (let x = 0; x <= 400; x += 20) d += `Q${x + 10} ${x % 40 ? 8 : 18} ${x + 20} ${12 + (x % 60 ? 2 : -2)}`;
  P(`${d}V100H0Z`, '#fffaf0', g);
  P('M0 22H400', 'none', g, { stroke: '#eadcc0', 'stroke-width': 1.2, 'stroke-dasharray': '3 5' });
}
export const tabMark = g => { P('M4 6Q4 2 8 2H32Q36 2 36 6V30L20 22L4 30Z', '#b5443c', g); P('M6 8H34', 'none', g, { stroke: '#d8726a', 'stroke-width': 1.6, 'stroke-linecap': 'round' }); };
// The post office stands in a wide snowy village: everything is drawn far past the picture's own box on both sides and
// above it, so on any screen the scene runs to the edges (the picture is fitted, not cropped) and its snow is the page's.
export const SNOW_PAGE = '#fbf8f1';
export function postOffice(g) {
  P('M-1600 -900H2400V360H-1600Z', '#dcebf1', g);
  cloud(g, 40, -70, 1.1); cloud(g, 700, -96, .9); cloud(g, -380, -40, 1); cloud(g, 1160, -60, 1.1);
  P('M-1600 210C-1300 150-1100 200-900 170S-500 140-300 180 100 150 340 178 560 140 780 176 1100 150 1300 184 1700 150 2400 176V360H-1600Z', '#c9dce5', g);
  // the village on either side, far off
  for (const [x, w, h, roof] of [[-560, 90, 70, '#a8564c'], [-430, 70, 56, '#4f7d68'], [-300, 84, 64, '#c08a3e'], [880, 80, 62, '#4f7d68'], [1000, 96, 74, '#a8564c'], [1140, 70, 54, '#c08a3e']]) {
    P(`M${x} 300V${300 - h}H${x + w}V300Z`, '#ecdcc0', g); P(`M${x - 8} ${300 - h + 2}L${x + w / 2} ${300 - h - 30} ${x + w + 8} ${300 - h + 2}Z`, roof, g);
    P(`M${x - 8} ${300 - h + 2}L${x + w / 2} ${300 - h - 30} ${x + w + 8} ${300 - h + 2} ${x + w} ${300 - h + 6} ${x + w / 2} ${300 - h - 22} ${x} ${300 - h + 6}Z`, '#fbf8f1', g);
    P(`M${x + w / 2 - 9} ${300 - h + 22}H${x + w / 2 + 9}V${300 - h + 38}H${x + w / 2 - 9}Z`, '#f3d48a', g);
  }
  for (const [x, h, v] of [[-660, 110, 1], [-190, 120, 0], [-90, 90, 2], [40, 120, 0], [110, 90, 1], [700, 130, 2], [760, 96, 0], [860, 100, 1], [1290, 120, 0], [1390, 96, 2]]) snowyFir(g, x, 304, h, v);
  // northern lights: pale paper ribbons high in the sky
  for (const [y, c, o] of [[-120, '#bfe3d2', .8], [-92, '#c9def0', .7], [-66, '#d6ecdf', .6]]) P(`M-1600 ${y}C-1000 ${y - 40}-600 ${y + 30} 0 ${y - 10}S700 ${y + 34} 1200 ${y - 16} 2000 ${y + 20} 2400 ${y}V${y + 18}C2000 ${y + 38} 1700 ${y + 4} 1200 ${y + 2}S600 ${y + 50} 0 ${y + 10}-1000 ${y - 20}-1600 ${y + 18}Z`, c, g, { opacity: o });
  // the post office (its gable filled, with a round window and a wreath)
  P('M250 150H550V312H250Z', '#ead7b6', g);
  P('M246 156L400 76 554 156Z', '#e4cfaa', g);
  C(400, 122, 20, '#6f4e3a', g); C(400, 122, 15, '#f3d48a', g); P('M400 107V137M385 122H415', 'none', g, { stroke: '#6f4e3a', 'stroke-width': 3 });
  C(400, 122, 23, 'none', g, { stroke: '#4f7d68', 'stroke-width': 6, 'stroke-dasharray': '3 4' }); holly(g, 400, 146, .32);
  P('M230 156L400 66 570 156 552 160 400 84 248 160Z', '#a8564c', g);
  P('M232 156C280 142 320 150 400 68 480 150 520 142 568 156L566 148C520 134 480 138 400 60 320 138 280 134 234 148Z', '#fbf8f1', g);
  // a string of lights under the eaves, clear of the name board
  P('M252 166C330 188 470 188 548 166', 'none', g, { stroke: '#4f6a62', 'stroke-width': 2 });
  for (let i = 1; i < 10; i++) { const t = i / 10, x = 252 + 296 * t, y = 166 + 4 * 22 * t * (1 - t); E(x, y + 6, 3.6, 5.4, ['#ef6f5e', '#f4c668', '#7fce9a', '#7cb8ec'][i % 4], g); }
  P('M300 196H500V232H300Z', '#6f4e3a', g); P('M308 202H492V226H308Z', '#f6ead2', g);
  shape('text', { x: 400, y: 221, 'text-anchor': 'middle', 'font-family': 'Georgia, serif', 'font-size': 15, 'font-weight': 700, fill: '#a8423b', 'letter-spacing': 1 }, g).textContent = 'NORTH POLE POST';
  P('M372 244H428V312H372Z', '#3f6653', g); P('M376 248H424V306H376Z', 'none', g, { stroke: '#2f5444', 'stroke-width': 3 }); C(418, 280, 3, '#e0b04f', g);
  for (const x of [276, 448]) { P(`M${x} 246H${x + 76}V286H${x}Z`, '#f3d48a', g); P(`M${x + 38} 246V286M${x} 266H${x + 76}`, 'none', g, { stroke: '#8a6248', 'stroke-width': 4 }); }
  holly(g, 400, 240, .5);
  // the red mailbox and the elf with a letter
  P('M600 240H640V312H600Z', '#8a6248', g); P('M584 200Q584 180 620 180 656 180 656 200V248H584Z', '#c0443b', g); P('M598 206H642V212H598Z', '#5e1f1c', g); star(g, 620, 228, 7);
  P('M186 312L192 258H230L236 312Z', '#4f7d68', g); C(211, 244, 15, '#f3cfa8', g); P('M194 238C198 216 220 206 238 204 230 214 232 228 230 238Z', '#4f7d68', g); C(240, 204, 4, '#e0b04f', g);
  C(206, 244, 2, '#2e2420', g); C(217, 244, 2, '#2e2420', g);
  P('M222 264L252 254 256 270 226 280Z', '#fbf3df', g); P('M222 264L239 271 252 254', 'none', g, { stroke: '#c9a46a', 'stroke-width': 2 });
  fence(g);
  P('M-1600 300C-1200 284-900 302-500 292S100 282 400 294 900 282 1300 296 2000 286 2400 294V900H-1600Z', SNOW_PAGE, g);
}
// the strip at the foot of the page: snowy firs and little houses along a ridge of snow
export function villageStrip(g) {
  P('M0 90C200 60 420 84 640 70S1080 50 1300 76 1500 64 1600 72V160H0Z', '#d8e7ee', g);
  for (const [x, h, v] of [[60, 70, 0], [140, 54, 1], [380, 64, 2], [520, 50, 0], [900, 70, 1], [1010, 52, 2], [1240, 66, 0], [1330, 50, 1], [1520, 62, 2]]) snowyFir(g, x, 120, h, v);
  for (const [x, w, h, roof] of [[230, 60, 44, '#a8564c'], [640, 70, 50, '#4f7d68'], [1100, 60, 42, '#c08a3e']]) {
    P(`M${x} 122V${122 - h}H${x + w}V122Z`, '#ecdcc0', g); P(`M${x - 6} ${122 - h + 2}L${x + w / 2} ${122 - h - 24} ${x + w + 6} ${122 - h + 2}Z`, roof, g);
    P(`M${x + w / 2 - 7} ${122 - h + 16}H${x + w / 2 + 7}V${122 - h + 28}H${x + w / 2 - 7}Z`, '#f3d48a', g);
  }
  P('M0 116C260 104 520 122 800 112S1300 104 1600 116V160H0Z', '#fffdf8', g);
}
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
function fence(g) { for (let x = 470; x < 560; x += 22) P(`M${x} 300V276L${x + 6} 270 ${x + 12} 276V300Z`, '#fffdf8', g); }
export function kraftPass(g) { P('M8 10C120 6 240 6 352 10 356 70 356 130 352 190 240 194 120 194 8 190 4 130 4 70 8 10Z', '#d8b98d', g); P('M18 20C120 17 240 17 342 20 345 70 345 130 342 180 240 183 120 183 18 180 15 130 15 70 18 20Z', '#e6cca4', g); C(30, 100, 7, '#c9a87e', g); C(30, 100, 4.5, '#f1e4cc', g); }
export const ring = color => g => { C(60, 60, 54, 'none', g, { stroke: color, 'stroke-width': 4 }); C(60, 60, 44, 'none', g, { stroke: color, 'stroke-width': 2 }); for (const y of [36, 84]) P(`M14 ${y}C30 ${y - 5} 44 ${y + 5} 60 ${y}S90 ${y - 5} 106 ${y}`, 'none', g, { stroke: color, 'stroke-width': 2, opacity: .7 }); };
export function envelopeBody(g) {
  P('M8 10C120 6 240 6 352 10 356 80 356 150 352 214 240 218 120 218 8 214 4 150 4 80 8 10Z', '#fbf3df', g);
  for (const [c, o] of [['#b5443c', 0], ['#4f6f9a', 14]]) shape('rect', { x: 16, y: 18, width: 328, height: 188, rx: 4, fill: 'none', stroke: c, 'stroke-width': 5, 'stroke-dasharray': '14 14', 'stroke-dashoffset': o, opacity: .75 }, g);
  P('M20 206L150 120M340 206L210 120', 'none', g, { stroke: '#e2d0ac', 'stroke-width': 2 });
  // its stamp
  P('M282 28H330V84H282Z', '#fffdf6', g); P('M287 33H325V79H287Z', '#dcebdf', g); pine(g, 306, 74, 36);
}
export const flap = g => P('M10 10C120 7 240 7 350 10L196 120C188 126 172 126 164 120Z', '#f6ead2', g);
export function lined(g) { P('M6 6C80 3 220 4 294 6 297 120 296 240 294 354 220 357 80 356 6 354 3 240 4 120 6 6Z', '#fffdf8', g); for (let y = 70; y < 340; y += 28) P(`M24 ${y}H276`, 'none', g, { stroke: '#d6e2ec', 'stroke-width': 1.5 }); P('M40 20V346', 'none', g, { stroke: '#efb7ae', 'stroke-width': 1.5 }); }
export function replySheet(g) { P('M6 6C80 3 220 4 294 6 297 120 296 240 294 354 220 357 80 356 6 354 3 240 4 120 6 6Z', '#fbf1da', g); holly(g, 262, 34, .55); star(g, 238, 22, 6); C(246, 316, 18, '#a8342f', g); C(246, 316, 12, '#c2453e', g); star(g, 246, 316, 7, '#7a2420'); }
export function emptyBox(g) { P('M60 150H100V230H60Z', '#8a6248', g); P('M30 90Q30 60 80 60 130 60 130 90V156H30Z', '#c0443b', g); P('M46 98H114V106H46Z', '#5e1f1c', g); star(g, 80, 128, 9); P('M0 228C60 220 120 232 200 226V240H0Z', '#fbf8f1', g); P('M150 228L156 178H190L196 228Z', '#4f7d68', g); C(172, 164, 14, '#f3cfa8', g); P('M156 158C160 138 180 130 198 128 190 138 192 150 190 158Z', '#4f7d68', g); C(168, 164, 2, '#2e2420', g); C(178, 164, 2, '#2e2420', g); P('M190 196L198 120', 'none', g, { stroke: '#8a6248', 'stroke-width': 4 }); P('M176 92H236V124H176Z', '#fbf3df', g, { transform: 'rotate(-6 206 108)' }); }

// small icons for the account card's rows
export const SMALL = {
  mail: g => { P('M4 10H36V32H4Z', '#fbf3df', g, { stroke: '#b08a5a', 'stroke-width': 1.5 }); P('M4 10L20 23 36 10', 'none', g, { stroke: '#b5443c', 'stroke-width': 2 }); },
  face: g => { for (let i = 0; i < 6; i++) P(`M20 20L${20 + Math.cos(i * Math.PI / 3) * 15} ${20 + Math.sin(i * Math.PI / 3) * 15}`, 'none', g, { stroke: '#7cb8ec', 'stroke-width': 3, 'stroke-linecap': 'round' }); C(20, 20, 4, '#7cb8ec', g); },
  door: g => { P('M10 4H30V36H10Z', '#8a6248', g); C(25, 21, 2, '#e0b04f', g); holly(g, 20, 9, .18); },
  google: g => { C(20, 20, 15, '#fffdf8', g, { stroke: '#d8c8a8', 'stroke-width': 1.5 }); P('M27 18H20V23H24.5C23.6 25.5 22 27 20 27 16 27 13 23.9 13 20S16 13 20 13C21.8 13 23.3 13.6 24.4 14.6L27.6 11.4C25.6 9.6 23 8.5 20 8.5 13.6 8.5 8.5 13.6 8.5 20S13.6 31.5 20 31.5C26 31.5 31 27 31 20 31 19.3 30.9 18.6 30.8 18Z', '#b5443c', g); },
};
