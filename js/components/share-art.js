// The picture shown when the site is shared (LINE, Facebook…: images/share.jpg, made by scripts/build-share-image.mjs):
// Santa's face in the Games page's wreath, under its bow, baubles hanging either side with paper snowflakes and little
// gold stars, on the site's cream paper. No words. Each layer is drawn in SHARE_BOX and cut with the site's paper filter.
import { shape } from './paper-art.js';
import { star } from './paper-props.js';
import { santaFace } from './north-pole-art.js';
import { wreathBow, wreathLeaves, wreathTails } from './game-wreath.js';
import { paperFlake } from './vending-workshop-art.js';

export const SHARE_BOX = '0 0 1200 630';
const C = (cx, cy, r, fill, g, extra = {}) => shape('circle', { cx, cy, r, fill, ...extra }, g);
const at = (g, x, y, s) => shape('g', { transform: `translate(${x} ${y}) scale(${s})` }, g);
// The wreath (its middle at 200, 214 of its 400 box) at the middle of the picture, a little high for the bow's room.
const RING = 1.62, ringAt = g => at(g, 600 - 200 * RING, 330 - 214 * RING, RING);
const SOFT_REDS = { bow: ['#b5443c', '#a8423b', '#bf5148'], tails: ['#a8423b', '#963b35'] };

// A bauble hanging on its thread from the top edge: its gold cap, a band round it, a gleam.
function bauble(g, x, length, r, fill, band) {
  shape('path', { d: `M${x} -10V${length}`, fill: 'none', stroke: '#a9845b', 'stroke-width': 2.4 }, g);
  shape('rect', { x: x - r * .32, y: length - 2, width: r * .64, height: r * .42, rx: 3, fill: '#d8a341' }, g);
  C(x, length + r * 1.4 - 2, r, fill, g);
  shape('path', { d: `M${x - r} ${length + r * 1.4 - 2}Q${x} ${length + r * 1.7} ${x + r} ${length + r * 1.4 - 2}`, fill: 'none', stroke: band, 'stroke-width': r * .22 }, g);
  C(x - r * .38, length + r * .95, r * .2, '#ffffff', g, { opacity: .45 });
}

export const SHARE_LAYERS = [
  // the cream paper, a few flakes of snow away from the middle
  { name: 'back', paper: { scale: 1.4, grain: .5, shadow: 0 }, draw: g => {
    shape('rect', { x: -20, y: -20, width: 1240, height: 670, fill: '#f6eddc' }, g);
    for (let i = 0; i < 26; i++) { const x = (i * 197 + 61) % 1200, y = (i * 113 + 29) % 630; if (Math.abs(x - 600) >= 300) C(x, y, 3 + (i % 3), '#ffffff', g, { opacity: .8 }); }
  } },
  // either side the same: baubles from the top, paper snowflakes, gold stars
  { name: 'sides', paper: { scale: .9, grain: .4, shadow: .22 }, draw: g => {
    bauble(g, 150, 150, 34, '#4f7d68', '#e0b04f'); bauble(g, 262, 70, 26, '#c9a45a', '#fbf3df'); bauble(g, 938, 70, 26, '#c9a45a', '#fbf3df'); bauble(g, 1050, 150, 34, '#a8564c', '#e0b04f');
    for (const [x, y, s] of [[120, 430, .9], [300, 520, .55], [1080, 430, .9], [900, 520, .55]]) paperFlake(at(g, x - 50 * s, y - 50 * s, s));
    for (const [x, y, r] of [[230, 330, 13], [90, 560, 10], [345, 260, 9], [970, 330, 13], [1110, 560, 10], [855, 260, 9]]) star(g, x, y, r, '#e0b04f');
  } },
  { name: 'wreath', paper: { scale: 1, grain: .4, shadow: .25 }, draw: g => wreathLeaves(ringAt(g)) },
  // the bow over the top, its tails going down behind Santa's hat
  { name: 'bow', paper: { scale: 1, grain: .4, shadow: .25 }, draw: g => { const ring = ringAt(g); wreathTails(ring, SOFT_REDS.tails); wreathBow(ring, SOFT_REDS.bow); } },
  { name: 'face', paper: { scale: 1, grain: .4, shadow: .25 }, draw: g => santaFace(at(g, 600 - 51 * 3, 352 - 51 * 3, 3)) },
];
