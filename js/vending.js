// The Christmas Market page (vending.html, docs/VENDING-MARKET.md): an old town's Christmas square in the snow at dusk,
// stood up in paper the way Santa's page is (components/vending-scene.js, laid out by services/market-layout.js): the
// vending machine in front (vending-machine.js, in the same scene), the Advent House on the right turned toward it
// (vending-advent.js), elves shopping at the stalls behind; and behind the machine the workshop (a React studio,
// src/components/Studio, handed in by the page as `studio`)
// where a thing from the machine is coloured in. Its title, in the coloured paper letters of the daytime pages, is on a
// cream sign that hangs where the string of stars across the sky begins, on any screen. Taken off the machine's stage,
// the street leans in toward it as a paper curtain comes over the page, the thing itself going along it (walking or
// hopping), and lifts on the workshop; back to the market the same way, the other way round. Touched, the machine or the Advent House is looked at closer: the view turns to it and draws in; there it
// is worked. Under reduced motion all of it simply comes and goes.
import { mountTitleArt } from './components/title-art.js';
import { paperLayer } from './components/paper-art.js';
import { TURN_ARROW_BOX, starGarland, turnArrow } from './components/vending-plaza-art.js';
import { mountCabinPaper } from './components/cabin-paper.js';
import { createSound } from './components/cabin-sound.js';
import { mountScene } from './components/vending-scene.js';
import { mountMachine, fetchModels } from './components/vending-machine.js';
import { mountAdvent } from './components/vending-advent.js';
import { mountSnowballs } from './components/vending-snowball.js';
import { prepareSheet } from './components/vending-coloring.js';
import { mountWalk } from './components/vending-walk.js';
import { backSign } from './components/vending-workshop-art.js';
import { MACHINE } from './services/market-layout.js';
import { ITEMS, VENDING } from './data/vending.js';

// Mounted by the React page (src/pages) when its route opens, unmounted when it closes (docs/REACT-SHELL.md): what the
// page used to release on `pagehide` is released by the returned function, and its listeners on the window and the
// document go with it. `studio` puts the workshop's studio into its place (src/components/Studio/mountStudio.jsx):
// mountStudio(host, { sound, onBack }) returns { open, item, close, focus, destroy }.
export function mount({ studio } = {}) {
  const unmounting = new AbortController(), teardowns = [];
  const listen = (target, type, listener, options = {}) => target.addEventListener(type, listener, { ...(typeof options === 'boolean' ? { capture: options } : options), signal: options.signal && AbortSignal.any ? AbortSignal.any([options.signal, unmounting.signal]) : options.signal ?? unmounting.signal });

  const page = document.querySelector('#vending'), market = page.querySelector('#market'), stage = page.querySelector('#vending-stage'), shop = page.querySelector('#workshop');
  const status = page.querySelector('#vending-status'), picker = page.querySelector('#vending-picker');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const nameOf = id => ITEMS.find(item => item.id === id)?.name ?? '';
  mountTitleArt(page.querySelector('#vending-title'), 'christmas-market');
  mountCabinPaper(page);
  // The title: its paper letters straight on the sky, as the other pages' titles are (no board under them since 12/14:
  // every board tried hung from or stood on nothing in particular; docs/VENDING-DESIGN.md §12): in the top left corner on
  // a wider screen, at the top under a string of stars on a phone or a tablet held upright (hangSign, css/vending.css).
  const heading = page.querySelector('.vending-heading');
  // On a phone or a tablet held upright, a string of stars across the top of the screen over the letters (shown with the
  // pinned title, css/vending.css); cut again only when the width changes.
  const garland = document.createElement('div'); garland.className = 'market-garland'; garland.setAttribute('aria-hidden', 'true'); heading.before(garland);
  let garlandWidth = 0;
  const hangGarland = () => {
    const w = Math.round(garland.clientWidth), h = Math.round(garland.clientHeight);
    if (!w || !h || w === garlandWidth) return; garlandWidth = w; garland.replaceChildren();
    paperLayer(garland, `0 0 ${w} ${h}`, 'market-garland-art', g => starGarland(g, w, h), { paper: { scale: .6, grain: .35, shadow: .18, rim: '#f7efe2' }, eager: true });
  };
  const garlandWatch = new ResizeObserver(hangGarland); garlandWatch.observe(garland);
  let signAt = '';
  function hangSign() {
    // (a phone held upright sees the square a part at a time: there the title stays at the top, as on the other pages)
    if (world.stops > 1) { if (signAt !== 'pinned') { signAt = 'pinned'; heading.classList.add('is-pinned'); heading.style.cssText = ''; } return; }
    // (a wider screen: the letters keep to the top left corner by the page's own layout, css/vending.css, no longer where
    // the square's picture puts them: on a short screen that pushed them in toward the machine)
    if (signAt !== 'corner') { signAt = 'corner'; heading.classList.remove('is-pinned'); heading.style.cssText = ''; }
  }

  // Should the street or the machine not come (no WebGL, a model missing), the four things are offered plainly instead.
  function offer() {
    if (picker.childElementCount) { picker.hidden = false; return; }
    const words = document.createElement('p'); words.textContent = VENDING.failed; picker.append(words);
    for (const { id, name } of ITEMS) { const button = document.createElement('button'); button.type = 'button'; button.dataset.item = id; button.textContent = name; picker.append(button); }
    picker.hidden = false;
  }
  // The machine is walked up to as the Advent House is (vending-advent.js): from the street its buttons, lever and stage are
  // out of reach (their layer is inert); a touch on it, or Enter on the button laid over it, walks up to it, square to its
  // front, and there they take a press. Esc, ✕ or a touch beside it goes back into the square.
  const spot = document.createElement('div'); spot.className = 'machine-spot'; market.append(spot);
  // Focus moved for the visitor shows its ring only when they are using the keyboard (a touch or a click leaves no box).
  let byKeys = false;
  listen(window, 'keydown', () => { byKeys = true; }, true); listen(window, 'pointerdown', () => { byKeys = false; }, true);
  const settle = node => node?.focus({ preventScroll: true, focusVisible: byKeys });
  const lift = document.createElement('button'), shut = document.createElement('button');
  lift.type = shut.type = 'button'; lift.className = 'machine-lift'; shut.className = 'machine-shut'; backSign(shut, VENDING.away); shut.hidden = true;
  lift.setAttribute('aria-label', VENDING.near); shut.setAttribute('aria-label', VENDING.away); spot.append(lift, shut);
  // Up at the machine, a paper tag on a red thread hangs by what to do next: the buttons, then the lever, then the tray.
  const tag = document.createElement('p'); tag.className = 'machine-tag'; tag.hidden = true; tag.setAttribute('aria-hidden', 'true'); spot.append(tag);
  const TAG_AT = { idle: ['keypad', 'left'], chosen: ['lever', 'right'], ready: ['tray', 'right'] };
  let atMachine = false, leaving = false, offs = [];
  const placeBox = (node, { left, top, width, height }) => Object.assign(node.style, { left: `${left.toFixed(1)}px`, top: `${top.toFixed(1)}px`, width: `${width.toFixed(1)}px`, height: `${height.toFixed(1)}px` });
  const onMachine = event => { const box = machine?.frame(), rect = world.host.getBoundingClientRect(), x = event.clientX - rect.left, y = event.clientY - rect.top; return Boolean(box) && x >= box.left && x <= box.left + box.width && y >= box.top && y <= box.top + box.height; };
  function up() {
    if (atMachine || leaving || !machine || world?.mode !== 'street') return;
    atMachine = true; lift.hidden = true; shut.hidden = false; world.host.classList.remove('is-pointing-machine'); sound?.play('whoosh');
    const [x, , z] = machine.middle();
    world.walk({ look: [x, MACHINE.height * .5, z], size: MACHINE.height / .9, wide: 1.5 }).then(() => {
      if (!atMachine) return; stage.inert = false;
      settle(stage.querySelector('.machine-button:not(:disabled)') ?? stage.querySelector('.machine-lever'));
    });
  }
  function away() {
    if (!atMachine) return; atMachine = false; leaving = true; stage.inert = true; shut.hidden = true; sound?.play('whoosh');
    world.walk(null).then(() => { leaving = false; if (atMachine) return; lift.hidden = false; settle(lift); });
  }
  lift.addEventListener('click', up); shut.addEventListener('click', away);
  listen(document, 'keydown', event => { if (event.key === 'Escape' && atMachine && shop.hidden && !event.defaultPrevented) { event.preventDefault(); away(); } });
  // A phone held upright sees the square a part at a time (vending-scene.js `turn`): a paper tag at the side says what lies
  // that way (降臨曆 ›, ‹ 販賣機) and turns the view there; a finger may drag it there too. Not while at the machine or
  // the house.
  const turns = document.createElement('div'); turns.className = 'market-turns'; turns.hidden = true; market.append(turns);
  // Each a wooden arrow (vending-plaza-art.js turnArrow, the Games page's signpost made small), pointing the way it turns,
  // over a slip of paper naming where it goes (a small brown arrow alone was lost against the brown stalls, 12/14).
  const turnButtons = [[-1, 'left', VENDING.turnLeft, VENDING.turnLeftName], [1, 'right', VENDING.turnRight, VENDING.turnRightName]].map(([by, side, label, place]) => {
    const button = document.createElement('button'); button.type = 'button'; button.className = `market-turn is-${side}`; button.setAttribute('aria-label', label);
    const art = document.createElement('span'); art.className = 'market-turn-art'; art.setAttribute('aria-hidden', 'true'); button.append(art);
    paperLayer(art, TURN_ARROW_BOX, '', turnArrow, { paper: { scale: .5, grain: .45, shadow: .26, rim: '#f7efe2' }, eager: true });
    const name = document.createElement('span'); name.className = 'market-turn-name'; name.setAttribute('aria-hidden', 'true'); name.textContent = place; button.append(name);
    button.addEventListener('click', () => { if (!world) return; world.turn(by); sound?.play('whoosh'); showTurns(); });
    turns.append(button); return button;
  });
  function showTurns() {
    const many = (world?.stops ?? 1) > 1 && world.mode === 'street' && !atMachine && shop.hidden && page.dataset.view !== 'advent';
    if (turns.hidden === many) turns.hidden = !many;
    if (many) { turnButtons[0].hidden = world.stop === 0; turnButtons[1].hidden = world.stop === world.stops - 1; }
  }
  function watchMachine() {
    stage.inert = true;
    offs.push(world.onFrame(hangSign));
    offs.push(world.onFrame(showTurns));
    offs.push(world.onFrame(() => {
      const next = atMachine && !leaving && !stage.inert && shop.hidden ? TAG_AT[machine?.state] : null;
      tag.hidden = !next;
      if (next) { const at = machine.point(next[0]); if (tag.textContent !== VENDING.next[machine.state]) tag.textContent = VENDING.next[machine.state]; tag.dataset.side = next[1]; Object.assign(tag.style, { left: `${at.x.toFixed(1)}px`, top: `${at.y.toFixed(1)}px` });
        // (drawn in close on a phone, the side it would go is off the screen: it goes the other side of what it points at)
        const room = tag.offsetWidth + 24; if (next[1] === 'right' && at.x + room > market.clientWidth) tag.dataset.side = 'left'; else if (next[1] === 'left' && at.x - room < 0) tag.dataset.side = 'right'; }
    }));
    offs.push(world.onFrame(() => {
      const box = machine?.frame(); if (!box) return;
      if (!atMachine) placeBox(lift, box);
    }));
    offs.push(world.onTap(event => {
      if (atMachine) { if (!onMachine(event)) away(); return true; }
      if (world.mode === 'street' && onMachine(event)) { up(); return true; }
      return false;
    }));
    const hover = event => {
      const machineHere = event.pointerType !== 'touch' && world?.mode === 'street' && !atMachine && onMachine(event);
      world.host.classList.toggle('is-pointing-machine', machineHere);
      world.host.classList.toggle('is-pointing-elf', event.pointerType !== 'touch' && !machineHere && Boolean(snow?.over(event)));
    };
    world.host.addEventListener('pointermove', hover); offs.push(() => world.host.removeEventListener('pointermove', hover));
  }

  let world = null, sound = null, machine = null, advent = null, workshop = null, snow = null, timer = 0;
  // The workshop's paper (its walls, table, crayons, tools: pictures of paper a phone draws slowly the first time) is
  // drawn once, unseen, a little after the market has opened, so tapping the thing on the stage opens it at once.
  let warmTimer = 0;
  function warm() {
    clearTimeout(warmTimer);
    warmTimer = setTimeout(() => {
      if (!shop.hidden || !document.body.contains(shop)) return;
      shop.classList.add('is-warming');
      requestAnimationFrame(() => requestAnimationFrame(() => shop.classList.remove('is-warming')));
    }, 2500);
  }
  teardowns.push(() => clearTimeout(warmTimer));
  // Built a part at a time, a frame between each (the workshop, the street, the Advent House, the machine), so the page's
  // loader keeps moving while it is all put up; leaving midway stops it there.
  let run = 0;
  const breath = () => new Promise(done => requestAnimationFrame(() => setTimeout(done, 0)));
  async function start() {
    const mine = ++run;
    fetchModels(); // (the machine's four models start downloading now, while the rest is built)
    sound = createSound();
    workshop = studio(shop.querySelector('.shop-work'), { sound, onBack: leaveShop }); globalThis.performance?.mark?.('hm:畫室建好');
    if (document.documentElement.classList.contains('is-loading')) listen(window, 'site-loader:done', warm, { once: true }); else warm();
    await breath(); if (mine !== run) return;
    try { world = mountScene(page.querySelector('.vending-scene'), page.querySelector('.market-front')); } catch (error) { console.error('The market could not be drawn', error); stage.dataset.state = 'failed'; offer(); return; }
    globalThis.performance?.mark?.('hm:街景建好');
    await breath(); if (mine !== run) return;
    const putUpAdvent = () => {
      if (mine !== run || advent) return;
      advent = mountAdvent(page.querySelector('#advent-stand'), { world, sound, onLift: near => { if (near) page.dataset.view = 'advent'; else delete page.dataset.view; } });
      globalThis.performance?.mark?.('hm:降臨曆建好');
    };
    // On a phone held upright the Advent House is the second stop, out of sight at first: it is put up once the page has
    // opened, so its paper does not hold up the machine and the loader (docs/LOAD-SPEED.md).
    if (world.stops > 1 && document.documentElement.classList.contains('is-loading')) listen(window, 'site-loader:done', () => setTimeout(putUpAdvent, 300), { once: true });
    else { putUpAdvent(); await breath(); if (mine !== run) return; }
    // What the machine is doing, read out: a pick, the delivery setting off, the thing on the stage; or why the lever did not go.
    machine = mountMachine(stage, { world, place: MACHINE, sound, onState: (state, id, note) => {
      if (state === 'running' && id) prepareSheet(id);
      const words = note ? VENDING[note] : { chosen: VENDING.chosen, running: VENDING.running, ready: VENDING.drop }[state];
      if (words) status.textContent = typeof words === 'function' ? words(nameOf(id)) : words;
      if (state === 'failed') offer();
    } });
    watchMachine(); globalThis.performance?.mark?.('hm:販賣機建好');
    // Snowballs for the elves down the street (vending-snowball.js): not while at the machine, the house or in the workshop.
    snow = mountSnowballs(world, { sound, allowed: () => !atMachine && shop.hidden && page.dataset.view !== 'advent' });
    // A phone held upright drags the view between the machine and the house (vending-scene.js); not while at either, or
    // in the workshop.
    world.draggable = () => !atMachine && shop.hidden && page.dataset.view !== 'advent';
  }

  // Into the workshop and back (12/17): a paper curtain comes over the page with a little gingerbread man walking on it
  // (components/vending-walk.js); behind it the street stops drawing and the workshop is put up (or the other way round),
  // which is the heavy part on a phone; then the curtain lifts, and the sheet drops onto the table at its own size, the
  // only sheet there is (no card flying over the square any more). Under reduced motion it simply changes.
  const walk = mountWalk(page); teardowns.push(() => walk.destroy());
  let trip = 0;
  function enterShop(id, at) {
    clearTimeout(timer); const mine = ++trip;
    const box = page.getBoundingClientRect();
    page.style.setProperty('--zoom-x', `${at.x - box.left}px`); page.style.setProperty('--zoom-y', `${at.y - box.top}px`);
    const putUp = arrive => {
      machine?.hold(true); world?.hold(true); market.inert = true;
      workshop.open(id, { arrive }); shop.hidden = false; page.classList.remove('is-leaning', 'is-backing'); page.dataset.mode = 'workshop';
      if (page.getBoundingClientRect().top < 0) page.scrollIntoView({ block: 'start', behavior: 'auto' });
    };
    if (motion.matches) { putUp(true); workshop.focus(); return; }
    sound?.play('whoosh'); page.classList.add('is-leaning');
    walk.show(VENDING.walkIn, 'in', id)
      .then(() => { if (mine !== trip) return; putUp(false); return walk.lift({ onLift: () => workshop.arrive() }); })
      .then(() => { if (mine === trip) workshop.focus(); });
  }
  function leaveShop() {
    clearTimeout(timer); const mine = ++trip;
    const putBack = () => {
      workshop.close(); shop.hidden = true; page.classList.remove('is-leaning'); page.dataset.mode = 'market';
      market.inert = false; world?.hold(false); machine?.hold(false);
    };
    const done = () => settle(stage.querySelector('.machine-button:not(:disabled)') ?? stage.querySelector('.machine-hit'));
    if (motion.matches) { putBack(); done(); return; }
    sound?.play('whoosh');
    walk.show(VENDING.walkOut, 'out', workshop.item)
      .then(() => { if (mine !== trip) return; putBack(); return walk.lift({ onLift: () => page.classList.add('is-backing') }); })
      .then(() => { if (mine !== trip) return; done(); timer = setTimeout(() => page.classList.remove('is-backing'), 700); });
  }
  const centreOf = node => { const box = node.getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height * .55 }; };
  // Taken off the stage: it pops up a little, then off to the workshop with it.
  stage.addEventListener('click', event => {
    if (!event.target.closest('.machine-tray')) return;
    const box = stage.getBoundingClientRect(), point = machine?.trayPoint(), id = machine?.takeOut();
    if (id) timer = setTimeout(() => enterShop(id, { x: box.left + point.x, y: box.top + point.y }), motion.matches ? 0 : 240);
  });
  picker.addEventListener('click', event => { const id = event.target.closest('[data-item]')?.dataset.item; if (id) enterShop(id, centreOf(picker)); });
  shop.addEventListener('keydown', event => { if (event.key === 'Escape' && !shop.hidden && !event.defaultPrevented) { event.preventDefault(); leaveShop(); } });
  // The page leaves and comes back through the back-forward cache: everything holding a WebGL context or timers goes, and
  // is built again.
  function stop() {
    run++; clearTimeout(timer); offs.forEach(off => off()); offs = []; machine?.destroy(); advent?.destroy(); snow?.destroy(); workshop?.destroy(); sound?.destroy(); world?.destroy();
    machine = advent = snow = workshop = sound = world = null; trip++; walk.reset(); page.classList.remove('is-leaning', 'is-backing'); signAt = ''; atMachine = leaving = false; lift.hidden = false; shut.hidden = true; stage.inert = false;
    shop.hidden = true; market.inert = false; page.dataset.mode = 'market'; delete page.dataset.view;
  }
  teardowns.push(stop);

  start();

  return () => { for (const teardown of teardowns.splice(0)) teardown({ persisted: false }); unmounting.abort(); garlandWatch.disconnect(); garland.remove(); };
}
