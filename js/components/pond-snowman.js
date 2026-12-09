// Tap the frozen pond: the ice opens, a paper snowman rises, waves, and sinks back. Phones only ripple the ice.
// Only transform and opacity animate.
import { paperLayer, shape } from './paper-art.js';

// The body sheet is wider than the snowman, so arms spread for single whip and boots below the base stay on the paper.
const PAPER = { scale: 1, grain: .45, shadow: .22 }, POND = '0 0 540 170', BODY = '-50 -10 240 270';
// paperLayer reads origins from the viewBox's top-left corner, so the shoulders are given in sheet coordinates.
const SHEET = ([x, y]) => [x + 50, y + 10];
const SNOW = '#fbf7ee', SNOW_SHADE = '#d9e5ea', INK = '#4b3d38', STICK = '#7a5a43', MITTEN = '#b5544c', BOOT = '#5a4a44', CUFF = '#f7efe1', SHOW_MS = 2600;
// The hole sits where pond.svg is deepest; its rim is the pond's own outline scaled down.
export const HOLE = { x: 270, y: 92, rx: 74, ry: 22 };

export function insideIce(u, v) {
  const dx = (u * 540 - 270) / 230, dy = (v * 170 - 90) / 52;
  return dx * dx + dy * dy <= 1;
}

function hole(parent) {
  shape('ellipse', { cx: HOLE.x, cy: HOLE.y, rx: HOLE.rx + 8, ry: HOLE.ry + 5, fill: '#e5f0f3' }, parent);
  shape('ellipse', { cx: HOLE.x, cy: HOLE.y, rx: HOLE.rx, ry: HOLE.ry, fill: '#5f8798' }, parent);
  shape('ellipse', { cx: HOLE.x, cy: HOLE.y + 4, rx: HOLE.rx * .8, ry: HOLE.ry * .6, fill: '#4c7385' }, parent);
}
// Only the near half of the rim is drawn in front, so the snowman reads as rising out of the water.
function lip(parent) {
  const { x, y, rx, ry } = HOLE;
  shape('path', { d: `M${x - rx - 8} ${y}A${rx + 8} ${ry + 5} 0 0 0 ${x + rx + 8} ${y}L${x + rx} ${y}A${rx} ${ry} 0 0 1 ${x - rx} ${y}Z`, fill: '#e5f0f3' }, parent);
  shape('path', { d: `M${x - rx * .6} ${y + ry * .95}C${x - 20} ${y + ry * 1.25} ${x + 30} ${y + ry * 1.2} ${x + rx * .55} ${y + ry * .95}`, stroke: '#ffffff', 'stroke-width': 3, 'stroke-linecap': 'round', fill: 'none' }, parent);
}

// A tai chi snowman in single whip: front palm up and out, back hand hooked, boots set in a bow stance.
function body(parent) {
  const ball = (cy, r) => {
    shape('circle', { cx: 70, cy, r, fill: SNOW }, parent);
    shape('path', { d: `M${70 + r * .35} ${cy - r * .92}A${r} ${r} 0 0 1 ${70 + r * .35} ${cy + r * .92}A${r * 1.3} ${r * 1.3} 0 0 0 ${70 + r * .35} ${cy - r * .92}Z`, fill: SNOW_SHADE }, parent);
  };
  ball(178, 42); ball(112, 30); ball(66, 23);
  shape('path', { d: 'M42 86C60 96 80 96 98 86L98 96C80 106 60 106 42 96Z', fill: '#b5544c' }, parent);
  shape('path', { d: 'M82 94L94 126L78 124Z', fill: '#a34a43' }, parent);
  shape('path', { d: 'M48 46H92M56 46L58 14H82L84 46Z', fill: '#5a4a44', stroke: '#5a4a44', 'stroke-width': 6, 'stroke-linejoin': 'round' }, parent);
  shape('path', { d: 'M57 38H83', stroke: '#b5544c', 'stroke-width': 6 }, parent);
  shape('path', { d: 'M70 64L98 70L70 74Z', fill: '#d98a4e' }, parent);
  for (const [cx, cy, r] of [[70, 112, 3.6], [70, 130, 3.6], [70, 158, 3.6]]) shape('circle', { cx, cy, r, fill: INK }, parent);
  shape('path', { d: 'M56 58Q61 55 66 58M74 58Q79 55 84 58', stroke: INK, 'stroke-width': 2.6, 'stroke-linecap': 'round', fill: 'none' }, parent);
  shape('path', { d: 'M64 79Q70 82 76 79', stroke: INK, 'stroke-width': 2.4, 'stroke-linecap': 'round', fill: 'none' }, parent);
  for (const cx of [54, 86]) shape('circle', { cx, cy: 72, r: 4, fill: '#e8a093', opacity: .7 }, parent);
}
// Front hand: an upright palm pushed out to the side.
function arm(parent) {
  shape('path', { d: 'M42 106C26 104 10 104 -10 104', stroke: STICK, 'stroke-width': 4, 'stroke-linecap': 'round', fill: 'none' }, parent);
  shape('path', { d: 'M-20 108C-25 96 -23 84 -17 82C-12 80 -8 86 -8 94L-8 110C-10 114 -18 114 -20 108Z', fill: MITTEN }, parent);
  shape('path', { d: 'M-8 98C-3 97 -2 102 -6 105', stroke: '#8f3f39', 'stroke-width': 2, 'stroke-linecap': 'round', fill: 'none' }, parent);
}
// Back hand: the hook, fingers gathered and pointing down.
function hipArm(parent) {
  shape('path', { d: 'M98 112C118 108 136 106 152 106', stroke: STICK, 'stroke-width': 4, 'stroke-linecap': 'round', fill: 'none' }, parent);
  shape('path', { d: 'M147 102C156 98 166 102 165 112C164 121 157 124 153 117C151 112 149 108 147 102Z', fill: MITTEN }, parent);
}
// Boots only show once the snowman is out of the water; the front foot turns out, the back foot braces.
// (drawn 6 up from where they stood, so their shadow and the paper's own end inside the box, not cut flat at its edge)
function boots(layer) {
  const parent = shape('g', { transform: 'translate(0 -6)' }, layer);
  shape('ellipse', { cx: 72, cy: 253, rx: 50, ry: 5, fill: '#8eaab6', opacity: .3 }, parent);
  shape('path', { d: 'M36 210L56 212L54 240L56 252L14 252C8 252 8 240 18 238L36 236Z', fill: BOOT }, parent);
  shape('path', { d: 'M86 212L106 210L112 236L128 240C136 242 136 252 128 252L100 252L96 240Z', fill: BOOT }, parent);
  shape('path', { d: 'M14 250H56M100 250H130', stroke: '#3f3330', 'stroke-width': 3, 'stroke-linecap': 'round' }, parent);
  shape('path', { d: 'M32 205L59 207L58 217L33 215Z', fill: CUFF }, parent);
  shape('path', { d: 'M83 207L109 204L110 214L85 216Z', fill: CUFF }, parent);
}

export function mountPondSurprise(stage, announce) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)'), phone = matchMedia('(max-width: 700px)');
  // A phone turned sideways is wide but short: the reindeer covers the ice beside the hole, so the snowman only floats up.
  const sideways = matchMedia('(min-width: 701px) and (max-height: 500px) and (pointer: coarse)');
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'pond-surprise';
  button.setAttribute('aria-label', '點冰湖，看看誰冒出來');
  paperLayer(button, POND, 'pond-hole', hole, { paper: PAPER, eager: true });
  for (const delay of [0, 1]) { const ring = document.createElement('i'); ring.className = 'pond-ripple'; ring.style.setProperty('--ring', delay); button.append(ring); }
  // Before anyone taps, faint rings keep rising from the middle of the ice, as if something is underneath.
  for (const delay of [0, 1, 2]) { const ring = document.createElement('i'); ring.className = 'pond-idle'; ring.style.setProperty('--idle', delay); button.append(ring); }
  const rise = document.createElement('span'), snowman = document.createElement('span');
  rise.className = 'pond-rise'; snowman.className = 'pond-snowman';
  paperLayer(snowman, BODY, 'pond-boots', boots, { paper: PAPER, eager: true });
  paperLayer(snowman, BODY, 'pond-hip', hipArm, { paper: PAPER, eager: true, origin: SHEET([98, 112]) });
  paperLayer(snowman, BODY, 'pond-body', body, { paper: PAPER, eager: true });
  paperLayer(snowman, BODY, 'pond-arm', arm, { paper: PAPER, eager: true, origin: SHEET([42, 106]) });
  rise.append(snowman); button.append(rise);
  paperLayer(button, POND, 'pond-lip', lip, { paper: PAPER, eager: true });
  stage.append(button);

  let timer = 0;
  const STATES = ['is-rising', 'is-floating', 'is-shown', 'is-rippling'];
  const finish = () => { clearTimeout(timer); timer = 0; button.classList.remove(...STATES); };
  function surprise() {
    if (STATES.some(name => button.classList.contains(name))) return;
    if (phone.matches) { if (!motion.matches) button.classList.add('is-rippling'); return; }
    announce?.(sideways.matches ? '冰湖裡浮出一個雪人！' : '冰湖裡冒出一個雪人，跳上冰面打起太極拳！');
    if (motion.matches) { button.classList.add('is-shown'); timer = setTimeout(finish, SHOW_MS); return; }
    button.classList.add(sideways.matches ? 'is-floating' : 'is-rising');
  }
  const onEnd = event => { if (['pond-rise', 'pond-float'].includes(event.animationName)) finish(); };
  // Only the phone's ripple-only tap ends with the rings; on wider screens the snowman's own animation ends the show.
  const onRipple = event => { if (event.animationName === 'pond-ripple' && event.target === lastRing && button.classList.contains('is-rippling')) finish(); };
  // A tap that lands on a character's empty stage, over the ice, still reaches the pond.
  const onPass = event => {
    const box = button.getBoundingClientRect();
    if (!box.width || !insideIce((event.detail.x - box.left) / box.width, (event.detail.y - box.top) / box.height)) return;
    event.preventDefault(); surprise();
  };
  const onHide = () => finish();
  button.addEventListener('click', surprise);
  snowman.addEventListener('animationend', onEnd);
  const lastRing = button.querySelectorAll('.pond-ripple')[1];
  button.addEventListener('animationend', onRipple);
  stage.addEventListener('character:pass-through', onPass);
  window.addEventListener('pagehide', onHide);
  return { surprise, destroy() {
    button.removeEventListener('animationend', onRipple); finish(); button.remove(); stage.removeEventListener('character:pass-through', onPass); window.removeEventListener('pagehide', onHide); } };
}
