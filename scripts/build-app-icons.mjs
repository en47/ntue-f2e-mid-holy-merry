// The app's icons for the home screen (docs/PWA.md): the header's red "h" mark (css/shared.css .brand-mark: a red paper
// blob, the letter in the title font, leaning like italics and turned a little) cut from paper on a cream sheet, a sprig
// of holly at its shoulder. Written to public/icons/ (Vite copies public/ before the service worker lists what to keep).
//   node scripts/build-app-icons.mjs
import fs from 'node:fs/promises';
import opentype from 'opentype.js';
import sharp from 'sharp';

const font = opentype.parse((await fs.readFile('assets/fonts/mountains-of-christmas-700.woff')).buffer);
const RED = '#ad3c3b', RIM = '#c9605b', SHADE = '#87302f', CREAM = '#fffbed', PAPER = '#f7efe2';

// The blob as the header has it: 45% 45% 35% 35% rounded corners on a box a little taller than wide.
function blob(w, h) {
  const tx = w * .45, ty = h * .45, bx = w * .35, by = h * .35;
  return `M${tx} 0H${w - tx}A${tx} ${ty} 0 0 1 ${w} ${ty}V${h - by}A${bx} ${by} 0 0 1 ${w - bx} ${h}H${bx}A${bx} ${by} 0 0 1 0 ${h - by}V${ty}A${tx} ${ty} 0 0 1 ${tx} 0Z`;
}
// The letter, centred on (0, 0).
function letter(size) {
  const path = font.getPath('h', 0, 0, size), box = path.getBoundingBox();
  return { d: path.toPathData(2), cx: (box.x1 + box.x2) / 2, cy: (box.y1 + box.y2) / 2 };
}
const leaf = (x, y, turn, fill) => `<path transform="translate(${x} ${y}) rotate(${turn})" fill="${fill}" d="M0 0C10-14 30-18 46-12C40-6 40 2 46 6C30 14 10 12 0 0Z"/>`;

// One icon: `mark` is how much of the side the blob takes (less for a maskable icon, whose edge may be cut away).
function icon(side, mark) {
  const w = side * mark * .94, h = side * mark, g = letter(h * .78);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}" viewBox="0 0 ${side} ${side}">
  <defs>
    <filter id="grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="${(.9 * 512 / side).toFixed(3)}" numOctaves="3" seed="7"/>
      <feColorMatrix values="0 0 0 0 .35  0 0 0 0 .22  0 0 0 0 .12  0 0 0 .09 0"/>
      <feComposite in2="SourceGraphic" operator="in"/>
    </filter>
    <filter id="drop" x="-20%" y="-20%" width="140%" height="150%">
      <feDropShadow dx="0" dy="${side * .014}" stdDeviation="${side * .012}" flood-color="#3a261b" flood-opacity=".28"/>
    </filter>
  </defs>
  <rect width="${side}" height="${side}" fill="${PAPER}"/>
  <rect width="${side}" height="${side}" fill="${PAPER}" filter="url(#grain)"/>
  <g transform="translate(${side / 2} ${side / 2}) rotate(-7) translate(${-w / 2} ${-h / 2})">
    <g filter="url(#drop)">
      <path d="${blob(w, h)}" fill="${RIM}" transform="translate(${-side * .006} ${-side * .006})"/>
      <path d="${blob(w, h)}" fill="${RED}"/>
    </g>
    <path d="${blob(w, h)}" fill="${RED}" filter="url(#grain)"/>
    <g transform="translate(${w / 2} ${h * .5}) skewX(-12)">
      <path d="${g.d}" transform="translate(${-g.cx + side * .006} ${-g.cy + side * .008})" fill="${SHADE}" opacity=".55"/>
      <path d="${g.d}" transform="translate(${-g.cx} ${-g.cy})" fill="${CREAM}"/>
    </g>
    <g transform="translate(${w * .8} ${h * .06}) scale(${side / 512 * mark / .7})">
      ${leaf(0, 0, -150, '#3f6653')}${leaf(0, 0, -30, '#4f7d68')}
      <circle cx="-4" cy="6" r="9" fill="#b5443c"/><circle cx="10" cy="10" r="8" fill="#c9605b"/><circle cx="2" cy="-6" r="7" fill="#a8423b"/>
    </g>
  </g>
</svg>`;
}

await fs.mkdir('public/icons', { recursive: true });
const out = [
  ['icon-192.png', 192, .7], ['icon-512.png', 512, .7],
  // (maskable: the system may cut the icon to a circle; everything stays inside the middle 80%)
  ['maskable-512.png', 512, .54],
  ['apple-touch-icon.png', 180, .66],
];
for (const [name, side, mark] of out) {
  await sharp(Buffer.from(icon(side, mark))).png({ compressionLevel: 9 }).toFile(`public/icons/${name}`);
  console.log(`public/icons/${name}`);
}
