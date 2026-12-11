// Snowballs for the market's elves (docs/VENDING-DESIGN.md §9): tap an elf and a ball of paper snow flies from where
// the visitor stands, in an arc, to its head; it breaks into bits that fall, a little heap stays on the hat, the elf
// jolts, a bubble pops up over its head ('!', or '!?' if hit again soon), it looks surprised and then laughs it off
// (the one carrying presents stops for a moment). Only while the whole street is on the screen (a computer, a tablet or
// a phone on its side): a phone held upright sees the elves only at its edge, and gets none of it, not even its paper.
// Under reduced motion nothing flies or jolts: the heap, the bubble and the faces just come and go.
import * as THREE from 'three';
import { cut } from './vending-scene.js';
import { SNOWBALL, SNOW_BITS, bubble } from './vending-square-art.js';

const PAPER = { scale: .3, grain: .35, shadow: .2, rim: '#fbf3e3' };
const FLIGHT = 450, SIZE = .12, BITS = 6, AT_ONCE = 3, AGAIN = 3000, PAUSE = 500;

export function mountSnowballs(world, { sound = null, allowed = () => true } = {}) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)'), timers = new Set(), live = new Set();
  const later = (ms, fn) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); };
  let gone = false;
  // Each picture cut once, the first time it is wanted.
  const maps = new Map();
  const art = (key, drawing, px) => { if (!maps.has(key)) maps.set(key, cut(drawing, { paper: PAPER, px }).then(canvas => world.texture(canvas))); return maps.get(key); };
  const ready = () => world.stops === 1 && world.mode === 'street' && allowed();
  function warm() {
    if (gone || world.stops !== 1) return;
    art('ball', SNOWBALL, 64); SNOW_BITS.forEach((bit, i) => art(`bit${i}`, bit, 32)); art('!', bubble('!'), 128); art('!?', bubble('!?'), 128);
    world.elves.forEach(elf => elf.warm());
  }
  if (document.documentElement.classList.contains('is-loading')) addEventListener('site-loader:done', () => later(1500, warm), { once: true }); else later(1500, warm);

  // A flat picture that always faces the eye, `size` metres wide. `onTop`: drawn over everything in the square (the bubble
  // and the ball: the pennants strung across the lane hang between the eye and the elf at the back, and hid its '!').
  function card(map, size, parent = world.scene, { onTop = false } = {}) {
    const material = new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: !onTop, toneMapped: false }), sprite = new THREE.Sprite(material);
    const { width = 1, height = 1 } = map.image ?? {}; sprite.scale.set(size, size * height / width, 1); if (onTop) sprite.renderOrder = 10; parent.add(sprite); live.add(sprite);
    return sprite;
  }
  const drop = sprite => { sprite.removeFromParent(); sprite.material.dispose(); live.delete(sprite); };

  // Which elf is under the pointer: its box on the screen, a little larger (they are small), the nearest one first.
  function elfAt(event) {
    if (!ready()) return null;
    const box = world.host.getBoundingClientRect(), x = event.clientX - box.left, y = event.clientY - box.top;
    let best = null;
    for (const elf of world.elves) {
      if (!elf.throwable) continue;
      const { x: ex, y: ey, z: ez } = elf.group.position, foot = world.project([ex, ey, ez]), top = world.project([ex, ey + elf.height, ez]);
      if (foot.depth <= 0) continue;
      const high = foot.y - top.y, half = high * elf.width / elf.height / 2 * 1.15;
      if (x >= foot.x - half && x <= foot.x + half && y >= top.y - high * .15 && y <= foot.y + high * .05 && (!best || foot.depth < best.depth)) best = { elf, depth: foot.depth };
    }
    return best?.elf ?? null;
  }

  const thrown = new WeakMap(), struck = new WeakMap(), turns = new WeakMap(), bubbles = new WeakMap();
  let flying = 0;
  async function toss(elf) {
    const now = performance.now();
    if (flying >= AT_ONCE || now - (thrown.get(elf) ?? -Infinity) < PAUSE) return;
    thrown.set(elf, now);
    if (motion.matches) { hit(elf); return; }
    flying++; sound?.play('whoosh');
    const map = await art('ball', SNOWBALL, 64);
    if (gone) return;
    // From a little below and right of the eye (a right hand throwing), 1.2 m ahead; over in an arc 0.25 m high.
    const ball = card(map, SIZE, world.scene, { onTop: true }), from = new THREE.Vector3(.25, -.3, -1.2).applyMatrix4(world.camera.matrixWorld), to = new THREE.Vector3(), start = performance.now();
    ball.position.copy(from);
    world.animate(() => {
      if (gone) return false;
      const u = Math.min(1, (performance.now() - start) / FLIGHT);
      ball.position.lerpVectors(from, elf.head(to), u); ball.position.y += .25 * 4 * u * (1 - u); ball.material.rotation = -u * 6;
      if (u < 1) return true;
      drop(ball); flying--; hit(elf, to); return false;
    });
  }

  // The hit: bits of snow, the heap on the hat, the jolt, the bubble, the faces.
  function hit(elf, at = elf.head()) {
    const now = performance.now(), again = now - (struck.get(elf) ?? -Infinity) < AGAIN, turn = {}; struck.set(elf, now); turns.set(elf, turn);
    const mine = () => !gone && turns.get(elf) === turn;
    sound?.play('thud');
    elf.cap(true); elf.hold(again ? 2.4 : 1.6); elf.mood('surprised');
    later(1100, () => { if (mine()) elf.mood('laugh'); });
    later(1100 + (again ? 2000 : 1200), () => { if (mine()) elf.mood('calm'); });
    later(5000, () => { if (mine()) elf.cap(false); });
    speak(elf, again ? '!?' : '!', again ? 1800 : 1200);
    if (motion.matches) return;
    burst(at);
    // the jolt: back and forth about its feet, dying away
    const start = performance.now();
    world.animate(() => {
      if (gone) return false;
      const t = (performance.now() - start) / 1000;
      elf.inner.rotation.z = .2 * Math.exp(-6 * t) * Math.sin(t * 17);
      if (t < .6) return true;
      elf.inner.rotation.z = 0; return false;
    });
  }

  // The bubble over its head: pops up (a little past its size and back), stays, fades.
  async function speak(elf, says, length) {
    const map = await art(says, bubble(says), 128);
    if (gone) return;
    const old = bubbles.get(elf); if (old) drop(old);
    const sign = card(map, .36, elf.group, { onTop: true }), top = elf.height + .22; sign.position.set(.08, top, 0); bubbles.set(elf, sign);
    const width = sign.scale.x, height = sign.scale.y, start = performance.now();
    world.animate(() => {
      if (gone || bubbles.get(elf) !== sign) return false;
      const t = performance.now() - start, grow = motion.matches ? 1 : t < 160 ? t / 160 * 1.12 : t < 260 ? 1.12 - (t - 160) / 100 * .12 : 1;
      sign.scale.set(width * grow, height * grow, 1); sign.position.y = top + .03 * (1 - grow);
      sign.material.opacity = t < length ? 1 : Math.max(0, 1 - (t - length) / 300);
      if (t < length + 300) return true;
      drop(sign); bubbles.delete(elf); return false;
    });
  }

  // Bits of snow thrown out from where it hit, falling to the cobbles and fading as they go.
  async function burst(at) {
    const pictures = await Promise.all(SNOW_BITS.map((bit, i) => art(`bit${i}`, bit, 32)));
    if (gone) return;
    const bits = Array.from({ length: BITS }, (_, i) => {
      const sprite = card(pictures[i % pictures.length], .035 + Math.random() * .02), angle = (i + Math.random() * .6) / BITS * Math.PI * 2;
      sprite.position.copy(at);
      return { sprite, velocity: new THREE.Vector3(Math.cos(angle) * (.35 + Math.random() * .3), .4 + Math.random() * .5, Math.sin(angle) * .25), spin: (Math.random() - .5) * 12 };
    });
    const start = performance.now(); let last = start;
    world.animate(() => {
      if (gone) return false;
      const now = performance.now(), dt = (now - last) / 1000, t = (now - start) / 1000; last = now;
      for (const { sprite, velocity, spin } of bits) {
        velocity.y -= 3.2 * dt; sprite.position.addScaledVector(velocity, dt); sprite.position.y = Math.max(.01, sprite.position.y);
        sprite.material.rotation += spin * dt; sprite.material.opacity = Math.min(1, Math.max(0, (.7 - t) / .3));
      }
      if (t < .7) return true;
      bits.forEach(({ sprite }) => drop(sprite)); return false;
    });
  }

  const off = world.onTap(event => { const elf = elfAt(event); if (!elf) return false; toss(elf); return true; });
  return {
    // whether the pointer is over an elf one could throw at (for the hand cursor)
    over: event => Boolean(elfAt(event)),
    destroy() {
      gone = true; off(); timers.forEach(clearTimeout); timers.clear();
      [...live].forEach(drop);
    },
  };
}
