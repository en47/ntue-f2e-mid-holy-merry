// The way between the square and the workshop (js/vending.js): a sheet of paper laid over the page, in the middle of it
// the thing taken off the machine going along a strip of snow, a line of words under it: the gingerbread man walks, the
// snowman hops, the little tree bounces swaying, the stocking hops on its heel. Right going in, left coming back. Everything that moves is a whole picture slid or turned (css/vending.css), so he keeps walking while
// the page is busy putting the workshop or the street up behind him; the curtain lifts once that is done.
import { paperLayer, shape } from './paper-art.js';

const PAPER = { scale: .5, grain: .4, shadow: .22, rim: '#fbf3e3' };
const BODY = '#b9783f', ICING = '#fffaf0', DARK = '#3b2a20';
const P = (g, d, fill, extra = {}) => shape('path', { d, fill, ...extra }, g);
const C = (g, cx, cy, r, fill) => shape('circle', { cx, cy, r, fill }, g);
const icing = { fill: 'none', stroke: ICING, 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };

// Head, body and arms in one piece (80 × 80): the legs are pictures of their own, turned at the hip.
function body(g) {
  P(g, 'M27 40L12 52', 'none', { stroke: BODY, 'stroke-width': 12, 'stroke-linecap': 'round' });
  P(g, 'M53 40L68 52', 'none', { stroke: BODY, 'stroke-width': 12, 'stroke-linecap': 'round' });
  P(g, 'M27 34Q40 29 53 34L55 70Q40 76 25 70Z', BODY);
  C(g, 40, 21, 15, BODY);
  P(g, 'M11 49l2 3 2-3 2 3', 'none', icing); P(g, 'M63 49l2 3 2-3 2 3', 'none', icing);
  C(g, 34.5, 19, 2.2, DARK); C(g, 45.5, 19, 2.2, DARK);
  C(g, 31, 25, 2.6, '#d77a6e'); C(g, 49, 25, 2.6, '#d77a6e');
  P(g, 'M34 26Q40 31 46 26', 'none', icing);
  P(g, 'M33 36L40 39 33 42Z', '#b5443c'); P(g, 'M47 36L40 39 47 42Z', '#b5443c'); C(g, 40, 39, 1.8, '#8f2f2a');
  C(g, 40, 50, 2.6, '#4f7d68'); C(g, 40, 59, 2.6, '#b5443c');
}
// One leg (16 × 34), hung from its top.
function leg(g) {
  P(g, 'M8 5L8 27', 'none', { stroke: BODY, 'stroke-width': 12, 'stroke-linecap': 'round' });
  P(g, 'M3.5 26l2.2-2.2 2.3 2.2 2.3-2.2 2.2 2.2', 'none', icing);
}
// A strip of snow (twice as wide as it shows, so it slides by one width and loops without a seam).
function snow(g) {
  for (const x0 of [0, 200]) P(g, `M${x0} 14Q${x0 + 25} 4 ${x0 + 50} 12T${x0 + 100} 11T${x0 + 150} 12T${x0 + 200} 14V30H${x0}Z`, '#fbf8f1');
  for (const [x, y] of [[30, 20], [92, 22], [150, 19], [230, 20], [292, 22], [350, 19]]) shape('ellipse', { cx: x, cy: y, rx: 7, ry: 2.2, fill: '#e6dccb' }, g);
}

// The other three, each one picture (80 × 100) that hops as a whole: the snowman (three balls of snow, hat, scarf, twig
// arms), the little tree in its pot (snow on its tiers, baubles, a star), the stocking (cuff, heel and toe, a candy cane).
function snowman(g) {
  const twig = { fill: 'none', stroke: '#7a5638', 'stroke-width': 2.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
  P(g, 'M26 46L12 38M15 40L11 34', 'none', twig); P(g, 'M54 46L68 38M65 40L70 35', 'none', twig);
  for (const [cy, r] of [[76, 21], [47, 15], [24, 12]]) C(g, 40, cy, r + 1.6, '#cfc5b4');
  C(g, 40, 76, 21, '#fbf8f1'); C(g, 40, 47, 15, '#fbf8f1'); C(g, 40, 24, 12, '#fbf8f1');
  P(g, 'M24 84Q40 95 56 84Q50 95 40 95T24 84Z', '#e9e3d8');
  P(g, 'M28 14H52V17H28Z', '#3b3438'); P(g, 'M32 2H48V15H32Z', '#3b3438'); P(g, 'M32 11H48V13.5H32Z', '#b5443c');
  C(g, 35.5, 22, 1.8, '#3b3438'); C(g, 44.5, 22, 1.8, '#3b3438'); P(g, 'M40 25L50 27.5 40 28.5Z', '#d9844d');
  P(g, 'M27 33Q40 39 53 33L53 38Q40 44 27 38Z', '#b5443c'); P(g, 'M46 37L52 52 45 53 42 39Z', '#a8423b');
  for (const y of [44, 52, 70, 80]) C(g, 40, y, 1.9, '#3b3438');
}
function tree(g) {
  P(g, 'M28 82H52L49 97H31Z', '#b5443c'); P(g, 'M26 80H54V85H26Z', '#a8423b'); P(g, 'M36 74H44V82H36Z', '#8a5a3c');
  P(g, 'M40 44L64 76H16Z', '#3f6653'); P(g, 'M40 28L58 56H22Z', '#4f7d68'); P(g, 'M40 12L52 38H28Z', '#3f6653');
  for (const d of ['M16 76Q28 70 40 74T64 76L62 72Q52 68 40 71T18 72Z', 'M22 56Q31 51 40 54T58 56L56 52Q48 48 40 51T24 52Z', 'M28 38Q34 34 40 36T52 38L50 34Q45 31 40 33T30 34Z']) P(g, d, '#fbf8f1');
  for (const [x, y, fill] of [[31, 66, '#b5443c'], [49, 64, '#e0b04f'], [40, 47, '#b5443c'], [33, 48, '#9fbdd2'], [46, 30, '#e0b04f']]) C(g, x, y, 2.8, fill);
  P(g, 'M40 1L42.6 7 49 7.4 44 11.4 45.6 17.6 40 14 34.4 17.6 36 11.4 31 7.4 37.4 7Z', '#e0b04f');
}
function stocking(g) {
  // (a straight leg under a fluffy cuff, the foot turned forward, the way he goes; heel and toe patched green, two cream
  // stripes round the leg, a loop to hang it by)
  P(g, 'M27 12Q19 2 27 1Q34 1 32 10', 'none', { stroke: '#b5443c', 'stroke-width': 2.6, 'stroke-linecap': 'round' });
  P(g, 'M26 22H54V58Q55 64 63 66Q76 69 76 81Q76 94 62 94H37Q26 94 26 82Z', '#b5443c');
  P(g, 'M26 72Q35 72 37 81Q38 89 37 94Q26 94 26 82Z', '#3f6653');
  P(g, 'M63 66Q76 69 76 81Q76 94 62 94Q67 87 66 79Q65 71 60 67Z', '#3f6653');
  for (const y of [36, 47]) P(g, `M26 ${y}H54V${y + 4.5}H26Z`, '#fbf3df');
  P(g, 'M21 12Q25 8 29 11Q33 7 37 11Q41 7 45 11Q49 7 53 11Q57 8 59 12V22Q57 26 53 23Q49 27 45 23Q41 27 37 23Q33 27 29 23Q25 26 21 22Z', '#fbf8f1');
}
const FIGURES = { snowman, tree, stocking };

export function mountWalk(host) {
  const walk = document.createElement('div'); walk.className = 'shop-walk'; walk.hidden = true; walk.setAttribute('aria-hidden', 'true');
  const stage = document.createElement('div'); stage.className = 'shop-walk-stage';
  const man = document.createElement('div'); man.className = 'shop-walk-man';
  const ground = document.createElement('div'); ground.className = 'shop-walk-ground';
  const words = document.createElement('p'); words.className = 'shop-walk-words';
  for (const side of ['is-back', 'is-front']) { const limb = document.createElement('div'); limb.className = `shop-walk-leg ${side}`; paperLayer(limb, '-2 -2 20 38', '', leg, { paper: PAPER, eager: true }); man.append(limb); }
  const torso = document.createElement('div'); torso.className = 'shop-walk-body'; paperLayer(torso, '0 0 80 80', '', body, { paper: PAPER, eager: true }); man.append(torso);
  const hoppers = Object.entries(FIGURES).map(([id, draw]) => { const one = document.createElement('div'); one.className = 'shop-walk-hopper'; one.dataset.figure = id; paperLayer(one, '-4 -4 88 108', '', draw, { paper: PAPER, eager: true }); return one; });
  const puddle = document.createElement('div'); puddle.className = 'shop-walk-shadow';
  paperLayer(ground, '0 0 400 30', 'shop-walk-snow', snow, { paper: { ...PAPER, shadow: .12 }, eager: true, preserveAspectRatio: 'none' });
  stage.append(ground, puddle, man, ...hoppers); walk.append(stage, words); host.append(walk);

  const wait = ms => new Promise(done => setTimeout(done, ms));
  const frames = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  let shownAt = 0;
  return {
    // Lays the curtain over the page with `figure` (an item's id) going along it; resolves once it covers it.
    show(line, way, figure = 'gingerbread') {
      words.textContent = line; walk.dataset.way = way; walk.dataset.figure = FIGURES[figure] ? figure : 'gingerbread'; walk.classList.remove('is-lifting'); walk.hidden = false;
      void walk.offsetWidth; walk.classList.add('is-on'); shownAt = performance.now();
      return wait(320);
    },
    // Lifts it, no sooner than `least` ms after it came (he takes a few steps), and once the page has drawn twice behind
    // it; `onLift` as it starts to fade.
    async lift({ least = 1100, onLift = () => {} } = {}) {
      await wait(Math.max(0, least - (performance.now() - shownAt))); await frames();
      onLift(); walk.classList.add('is-lifting'); await wait(380);
      walk.hidden = true; walk.classList.remove('is-on', 'is-lifting');
    },
    reset() { walk.hidden = true; walk.classList.remove('is-on', 'is-lifting'); },
    destroy() { walk.remove(); },
  };
}
