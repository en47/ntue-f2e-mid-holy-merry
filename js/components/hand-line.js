// A hand's waver baked into the lines themselves (docs/VENDING-SPEED.md). The coloring sheet used to look at its drawing
// through an SVG displacement filter (and each of its two dozen parts through a noise filter for the crayon's grain):
// a phone redraws every filter whenever anything on the sheet changes, which made colouring crawl and could run a phone
// out of memory. Here each path is walked once, a point every `step` units, and every point pushed by the same kind of
// smooth noise the filter used (fractal value noise at `frequency`, two octaves, up to `scale` units), so the lines
// waver just as before and the sheet is plain shapes. The paths here are absolute (`M` starts each piece), as the
// coloring pages are; each piece is walked on its own and closed again if it was closed.
const NS = 'http://www.w3.org/2000/svg';

// Smooth noise in [0, 1]: random values on a grid, eased between; `seed` makes a separate field for each direction.
function hash(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function smooth(x, y, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, ease = t => t * t * (3 - 2 * t), u = ease(fx), v = ease(fy);
  const a = hash(x0, y0, seed), b = hash(x0 + 1, y0, seed), c = hash(x0, y0 + 1, seed), d = hash(x0 + 1, y0 + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function noise(x, y, { frequency = .045, seed = 7 } = {}) {
  return (smooth(x * frequency, y * frequency, seed) + .5 * smooth(x * frequency * 2, y * frequency * 2, seed + 101)) / 1.5;
}

let probe = null;
function measure(d) {
  if (!probe) {
    const holder = document.createElementNS(NS, 'svg');
    holder.setAttribute('aria-hidden', 'true'); holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;visibility:hidden';
    probe = document.createElementNS(NS, 'path'); holder.append(probe); document.body.append(holder);
  }
  probe.setAttribute('d', d);
  return probe;
}
const cache = new Map();
// One path, wavered (the same path always comes out the same).
export function waver(d, { scale = 3, frequency = .045, step = 2.5 } = {}) {
  const key = `${scale}|${frequency}|${step}|${d}`;
  if (cache.has(key)) return cache.get(key);
  const out = [];
  for (const piece of d.split(/(?=M)/).map(each => each.trim()).filter(Boolean)) {
    const path = measure(piece), length = path.getTotalLength(), closed = /Z\s*$/i.test(piece), count = Math.max(2, Math.ceil(length / step));
    const points = [];
    for (let i = 0; i <= (closed ? count - 1 : count); i++) {
      const { x, y } = path.getPointAtLength(length * i / count);
      points.push(`${(x + scale * (noise(x, y, { frequency, seed: 7 }) - .5)).toFixed(1)} ${(y + scale * (noise(x, y, { frequency, seed: 19 }) - .5)).toFixed(1)}`);
    }
    out.push(`M${points.join('L')}${closed ? 'Z' : ''}`);
  }
  const result = out.join('');
  cache.set(key, result);
  return result;
}
// A coloring page with every part and ink line wavered, worked out once per page.
const pages = new WeakMap();
export function waveredPage(page) {
  if (!pages.has(page)) pages.set(page, { parts: page.parts.map(d => waver(d)), ink: page.ink.map(d => waver(d)), under: (page.under ?? []).map(([after, d]) => [after, waver(d)]) });
  return pages.get(page);
}
// The crayon's grain: specks the colour of the paper where the wax did not catch, drawn once into a small picture and
// tiled over the coloured parts (on the bare paper they are the paper's own colour, so they do not show).
let specks = null;
export function speckPicture(size = 256) {
  if (specks) return specks;
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const context = canvas.getContext('2d'), image = context.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    // fine, uneven noise (stretched a little across, as wax drags), kept only where it runs low
    const n = (hash(x, Math.floor(y * .6), 11) * .55 + noise(x * 2.2, y * 1.3, { frequency: .5, seed: 23 }) * .45), alpha = Math.max(0, Math.min(1, (.36 - n) * 6));
    const at = (y * size + x) * 4; image.data.set([250, 242, 224, Math.round(alpha * 235)], at);
  }
  context.putImageData(image, 0, 0);
  specks = canvas.toDataURL('image/png');
  return specks;
}
