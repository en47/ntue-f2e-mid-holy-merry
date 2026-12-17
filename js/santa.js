import { mountCabinBackdrop } from './components/cabin-backdrop.js';
import { mountCabinPaper } from './components/cabin-paper.js';
import { mountCabinChat } from './components/cabin-chat.js';
import { paperLayer, shape } from './components/paper-art.js';
import { lookArrows, star } from './components/paper-props.js';
import { headingGlyphs } from './data/heading-glyphs.js';
import { mountGuides } from './components/cabin-guides.js';
import { KEY as RECORD, RESET_AT, pickRecord } from './services/cabin-progress.js';

// Mounted by the React page (src/pages) when its route opens, unmounted when it closes (docs/REACT-SHELL.md): what the
// page used to release on `pagehide` is released by the returned function, and its listeners on the window and the
// document go with it.
export function mount() {
  const unmounting = new AbortController(), teardowns = [];
  const listen = (target, type, listener, options = {}) => target.addEventListener(type, listener, { ...(typeof options === 'boolean' ? { capture: options } : options), signal: options.signal && AbortSignal.any ? AbortSignal.any([options.signal, unmounting.signal]) : options.signal ?? unmounting.signal });

  // The cabin loads on its own: the page, title and footer work even when WebGL or the model does not.
  const stage = document.querySelector('#cabin-stage'), status = document.querySelector('#cabin-status'), away = document.querySelector('#cabin-away');
  const back = document.querySelector('#cabin-back'), tip = document.querySelector('#cabin-tip'), explore = [...document.querySelectorAll('.cabin-explore [data-spot]')], looks = [...document.querySelectorAll('.cabin-explore [data-look]')];
  const SPOTS = ['mailbox', 'reindeer', 'snowman', 'stable'], ROOMS = ['hearth', 'desk', 'musicbox', 'globe', 'shelf', 'secret'], FOUND = 'holy-merry:cabin:found', TIP = 'holy-merry:cabin:tip';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  // The flight down over the village is for a large desktop window; a phone, a tablet or a small window starts at the house.
  const roomy = matchMedia('(min-width: 1100px) and (min-height: 650px) and (hover: hover) and (pointer: fine)');
  // A phone held sideways: the cabin is as tall as the screen (css/santa.css), so opening a corner or the room scrolls it fully
  // into view, with the trays down its right side.
  const sideways = matchMedia('(orientation: landscape) and (max-height: 500px)'), cabinBox = stage.closest('.cabin');
  function fitSideways() {
    const box = cabinBox.getBoundingClientRect();
    if (sideways.matches && (box.top < -1 || box.bottom > innerHeight + 1)) cabinBox.scrollIntoView({ block: 'start', behavior: motion.matches ? 'auto' : 'smooth' });
  }
  mountCabinBackdrop(document.querySelector('.cabin-backdrop'));
  mountCabinPaper(document.querySelector('.cabin'));
  // Talking with Santa in the room: his portrait in the corner, and the card his preset lines open in (cabin-chat.js).
  const chat = mountCabinChat(stage, { onOpen: () => play?.chat(), onNote: () => play?.chairNote() });

  // Corners already found stay found on this browser (a convenience: an empty store just starts over).
  // Ids no longer in the yard (the elf that used to sit in a fir) are dropped.
  let found = new Set(); try { found = new Set((JSON.parse(localStorage.getItem(FOUND)) || []).filter(id => SPOTS.includes(id))); } catch { /* start fresh */ }
  let cabin = null, play = null, guides = null, generation = 0, enterTimer = 0, stopLook = () => {};
  const progress = value => { stage.dataset.progress = String(Math.round(value * 100)); };
  const markExplore = () => explore.forEach(button => button.classList.toggle('is-found', found.has(button.dataset.spot)));

  // The story with the account (12/17): a visitor who has signed in on this browser before has the account's copy looked at
  // while the cabin loads; the further one is kept (cabin-progress.js `pickRecord`): the account's comes into this browser
  // before the story starts, or this browser's goes up. Every save after that goes up a moment later. A guest, or a browser
  // that has never signed in, wakes no Firebase at all. Signed in on this page, the page opens again with the account's.
  const stored = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const signedBefore = () => stored('holy-merry:account') === '1';
  const cloud = () => import('./services/cabin-cloud.js').then(module => module.cabinCloud);
  let sendTimer = 0, sendOwed = false;
  async function bringIn() {
    const account = await cloud(), there = await account.pull(), here = { record: stored(RECORD), found: stored(FOUND) };
    const pick = pickRecord(here, there, Number(stored(RESET_AT)) || 0);
    if (pick === 'cloud') { localStorage.setItem(RECORD, there.record); localStorage.setItem(FOUND, there.found); return true; }
    if (pick === 'local') await account.push(here); else if (pick === 'clear') await account.remove();
    return false;
  }
  const settled = (work, ms) => Promise.race([work.catch(() => false), new Promise(done => setTimeout(() => done(false), ms))]);
  function sendSoon() {
    if (!signedBefore()) return;
    sendOwed = true; clearTimeout(sendTimer); sendTimer = setTimeout(sendNow, 2500);
  }
  function sendNow() { clearTimeout(sendTimer); if (!sendOwed) return; sendOwed = false; cloud().then(account => account.push({ record: stored(RECORD), found: stored(FOUND) })).catch(() => {}); }
  listen(window, 'holy-merry:signed-in', () => { bringIn().then(changed => { if (changed) location.reload(); }).catch(() => {}); });
  teardowns.push(sendNow);

  function onFound(id) {
    if (found.has(id)) return;
    found.add(id); try { localStorage.setItem(FOUND, JSON.stringify([...found])); } catch { /* still lit for this visit */ }
    sendSoon();
    cabin?.repaint('sign', { stars: found.size }); markExplore();
    status.textContent = found.size === SPOTS.length ? '招牌上的星星全亮了！院子裡的秘密你全找到了。' : `發現了一個角落（${found.size}/${SPOTS.length}），招牌上又亮了一顆星。`;
  }
  function onView(view) {
    if (view !== 'outside') { tip.classList.add('is-gone'); welcome?.stop(); fitSideways(); }
    back.hidden = view === 'outside'; back.textContent = view === 'inside' ? '← 走出門外' : ROOMS.includes(view) ? '← 回到房間' : '← 回到小屋前'; clearTimeout(enterTimer); play?.leave();
    if (SPOTS.includes(view) || ROOMS.includes(view)) enterTimer = setTimeout(() => play?.enter(view), motion.matches ? 0 : 1000);
    if (view === 'inside') play?.inRoom();
    if (view === 'outside') { play?.outside(); chat.setAway(Boolean(cabin && !cabin.santaHome)); }
    if (view === 'outside' && touchOutside) { const id = touchOutside; touchOutside = ''; setTimeout(() => cabin?.touch(id), motion.matches ? 0 : 1200); }
    if (view === 'inside') status.textContent = '推開門走進屋裡：聖誕老人坐在火爐邊。拖曳可以環顧整個房間，點門口就能出去。';
    if (view === 'hearth') status.textContent = '走到壁爐前：可以從柴籃添柴，也可以壓一壓風箱。';
    if (view === 'desk') status.textContent = '走到書桌前：可以抽一封信來讀，也可以蓋郵戳、封火漆。';
    if (view === 'musicbox') status.textContent = '走到音樂盒前：轉幾圈發條，它就會叮叮咚咚地轉起來。';
    if (view === 'globe') status.textContent = '拿起爐台上的雪花球：左右搖一搖，看雪花慢慢落下。';
    if (view === 'secret') status.textContent = '走進書櫃後的小房間：牆上掛著名牌，桌上擺著一本小冊子。';
    if (view === 'shelf') status.textContent = '走到書櫃前，看看架上的書。';
    if (view === 'outside') status.textContent = '回到屋外。往左轉是遊樂場和許願角，往右轉是海邊和燈塔，雪山在小屋後面。';
  }
  back.addEventListener('click', () => cabin?.back());
  explore.forEach(button => button.addEventListener('click', () => { cabin?.setView(button.dataset.spot); back.focus(); }));
  looks.forEach(button => button.addEventListener('click', () => { cabin?.look(button.dataset.look); stage.querySelector('.cabin-gesture').focus(); }));
  // The world signpost (the way home) from the list too: in the yard it is read at once; from anywhere else, once back out.
  let touchOutside = '';
  document.querySelectorAll('.cabin-explore [data-touch]').forEach(button => button.addEventListener('click', () => { if (!cabin) return; if (cabin.view === 'outside') cabin.touch(button.dataset.touch); else { touchOutside = button.dataset.touch; cabin.setView('outside'); } }));
  // Escape steps back once (from the hearth to the room, from the room out of the door); the scene may have taken it already.
  listen(document, 'keydown', event => { if (event.key === 'Escape' && !event.defaultPrevented && cabin && cabin.view !== 'outside') { cabin.back(); stage.querySelector('.cabin-gesture').focus(); } });
  markExplore();

  // A one-time hint. On a first visit, before the mailbox has been opened, the visitor is welcomed instead (`welcomeIn`);
  // afterwards it says how to look around, gone after the first touch of the scene.
  function showTip() {
    let seen = false; try { seen = sessionStorage.getItem(TIP) === '1'; sessionStorage.setItem(TIP, '1'); } catch { /* show it anyway */ }
    if (seen) return;
    // (the arrows that say the view turns come once the welcome has folded away)
    if (!found.has('mailbox')) { welcomeIn(() => { stopLook = lookAround(() => {}); }); return; }
    tip.hidden = false;
    const hide = () => tip.classList.add('is-gone');
    stage.addEventListener('pointerdown', hide, { once: true }); setTimeout(hide, 8000);
  }
  // Whether this opening welcomes the visitor (a first visit, the mailbox not yet opened, not yet welcomed in this tab).
  const welcomeDue = () => { let seen = false; try { seen = sessionStorage.getItem(TIP) === '1'; } catch { /* welcome anyway */ } return !seen && !found.has('mailbox'); };
  // Every time the page opens, once the loader has gone and the view has come down: two paper arrows under the cabin,
  // swaying, say the view turns left and right (a swipe, or a drag with a mouse). A touch, or a few seconds, puts them away,
  // and then the rest of the opening goes on (the tip). On a first visit the welcome comes first, the moment the view has
  // come down, and the arrows once it has folded away. Returns how to put them away at once.
  const LOOK_FOR = 3200, touch = matchMedia('(pointer: coarse)');
  function lookAround(then) {
    const hint = el('div', 'cabin-look', stage); hint.setAttribute('aria-hidden', 'true');
    paperLayer(el('span', 'cabin-look-art', hint), '0 0 120 56', '', lookArrows, PAPER);
    el('span', 'cabin-look-words', hint, touch.matches ? '左右滑動，看看四周' : '左右拖曳，看看四周');
    let gone = false;
    const away = (go = true) => { if (gone) return; gone = true; clearTimeout(timer); stage.removeEventListener('pointerdown', away); hint.classList.add('is-gone'); setTimeout(() => hint.remove(), 600); if (go) then(); };
    const timer = setTimeout(away, LOOK_FOR); stage.addEventListener('pointerdown', () => away(), { once: true });
    return () => away(false);
  }
  // The welcome, a story card standing up over the village like the first page of a pop-up book once the camera has come
  // down: a cream page laid on a kraft one (its thickness shows at the edge), a red ribbon wrapped round its top with the
  // words "Welcome to / Christmas Village" in English paper letters (as the cabin's sign) rising above it, and under the
  // ribbon, in the same hand, what morning it is and where to start. The village behind is softly veiled while it stands.
  // After a while to read, it folds back down and the village is left clear; a touch of the card, of the scene or a key
  // folds it at once (the card takes that touch, so nothing behind it is pressed by mistake). Then a little envelope bobs
  // over the mailbox to point it out (pressed, it opens the mailbox), following the mailbox as the view turns and hidden
  // when it is out of sight, until the visitor goes to the mailbox (or anywhere else).
  const el = (tag, className, parent, text) => { const node = document.createElement(tag); node.className = className; if (text) node.textContent = text; parent.append(node); return node; };
  const PAPER = { paper: { scale: .3, grain: .45, shadow: .3 }, eager: true };
  // The welcome's words in paper letters, each its own colour with a cream rim, as on the cabin's sign: "Welcome to" small
  // above, "Christmas Village" across a slim red ribbon (its ends folded back and notched), standing out above and below it.
  const SIGN_INKS = ['#b5443c', '#c08a3e', '#3f6653', '#b5604a', '#3f6653'];
  function words(g, key, cx, top, width, rim) {
    const { box, glyphs } = headingGlyphs[key], scale = width / Number(box.split(' ')[2]);
    const group = shape('g', { transform: `translate(${cx - width / 2} ${top}) scale(${scale})` }, g);
    glyphs.filter(({ char }) => char !== ' ').forEach(({ d }, i) => shape('path', { d, fill: SIGN_INKS[i % SIGN_INKS.length], stroke: '#fffaf0', 'stroke-width': rim, 'paint-order': 'stroke', 'stroke-linejoin': 'round' }, group));
  }
  function ribbon(g) {
    for (const side of [v => v, v => 520 - v]) {
      shape('path', { d: `M${side(14)} 104H${side(58)}V136H${side(14)}L${side(26)} 120Z`, fill: '#8f3530' }, g);
      shape('path', { d: `M${side(48)} 128L${side(58)} 136V128Z`, fill: '#6b2724' }, g);
    }
    shape('path', { d: 'M48 96H472V128H48Z', fill: '#b5443c' }, g);
    words(g, 'welcome-to', 260, 2, 196, 16);
    words(g, 'christmas-village', 260, 46, 472, 16);
  }
  // The envelope over the mailbox: cream, its flap folded down, a red wax seal and a gold glint.
  function envelope(g) {
    shape('rect', { x: 4, y: 12, width: 56, height: 36, rx: 3, fill: '#fbf3df' }, g);
    shape('path', { d: 'M5 47L25 30M59 47L39 30', fill: 'none', stroke: '#e0cfa8', 'stroke-width': 1.6 }, g);
    shape('path', { d: 'M5 14L32 34 59 14', fill: 'none', stroke: '#c9a46a', 'stroke-width': 2, 'stroke-linejoin': 'round' }, g);
    shape('circle', { cx: 32, cy: 33, r: 6, fill: '#b5443c' }, g);
    star(g, 55, 8, 7, '#e0b04f');
  }
  // How long (seconds) the village is seen alone first and the card stays up once it has stood; it stands in about a
  // second and folds in `fold`, or `quick` when touched (css/santa.css); under reduced motion it simply comes and goes.
  const OPENING = { first: .6, read: 9, fold: .7, quick: .4 };
  // Each line in phrases, so a narrow card breaks a line only after its comma.
  const WELCOME_LINES = [['今天是聖誕節的早晨。'], ['經過一整夜的忙碌，', '聖誕老人終於回到了村莊。'], ['聽說他在郵筒裡留了一封信，', '要不要去看看呢？']];
  let welcome = null;
  function welcomeIn(after = () => {}) {
    const sign = el('div', 'cabin-welcome', stage), card = el('div', 'welcome-card', sign), banner = el('div', 'welcome-banner', card);
    paperLayer(banner, '0 0 520 160', 'welcome-ribbon', ribbon, PAPER);
    el('span', 'sr-only', banner, 'Welcome to Christmas Village').lang = 'en';
    WELCOME_LINES.forEach((phrases, i) => { const line = el('p', 'welcome-line', card); line.style.setProperty('--i', i); for (const phrase of phrases) el('span', '', line, phrase); });
    const marker = el('button', 'mail-marker', stage); marker.type = 'button'; marker.hidden = true; marker.setAttribute('aria-label', '打開郵筒');
    paperLayer(marker, '0 0 64 52', '', envelope, PAPER);
    marker.addEventListener('click', () => cabin?.setView('mailbox'));
    let frame = 0, told = false;
    const follow = () => {
      const box = stage.dataset.view === 'outside' ? cabin?.sheetRect('mailbox', [.3, .15, .7, .15]) : null;
      // (out to one side, as on a phone drawn in on the cabin: it waits at that edge, pointing the way, and still opens it)
      const shown = Boolean(box && box.top > 0 && box.top < stage.clientHeight), x = box ? box.left + box.width / 2 : 0, edge = 34, side = x < edge ? 'left' : x > stage.clientWidth - edge ? 'right' : '';
      // (a phone held upright: the cabin's name board stands right over the mailbox, so the envelope waits beside it instead,
      // pointing back at it)
      const beside = !side && stage.clientWidth < stage.clientHeight && stage.clientWidth < 560;
      marker.hidden = !shown; marker.dataset.edge = beside ? 'beside' : side;
      if (shown && beside) Object.assign(marker.style, { left: `${box.left + box.width + 34}px`, top: `${box.top + 44}px` });
      else if (shown) Object.assign(marker.style, { left: `${Math.min(stage.clientWidth - edge, Math.max(edge, x))}px`, top: `${side ? stage.clientHeight * .56 : box.top}px` });
      frame = requestAnimationFrame(follow);
    };
    const tell = () => { if (!told) { told = true; status.textContent = WELCOME_LINES.flat().join(''); } };
    const timers = [], events = new AbortController(), step = name => { sign.dataset.step = name; };
    const at = (seconds, fn) => timers.push(setTimeout(fn, seconds * 1000));
    // It stands and is read (and read out), then folds away; the envelope comes once it has gone down.
    at(OPENING.first, () => { step('open'); tell(); });
    at(OPENING.first + OPENING.read, () => fold(false));
    // While it stands, and a moment after it has gone, a touch only puts it away: it never reaches the village behind (a
    // tap that happened to land on the cabin's door would otherwise walk the visitor straight in).
    const guard = new AbortController(), swallow = event => { event.stopPropagation(); if (event.cancelable) event.preventDefault(); };
    for (const type of ['pointerdown', 'pointerup', 'click']) stage.addEventListener(type, event => { if (type === 'pointerdown') fold(true); swallow(event); }, { capture: true, signal: guard.signal });
    let folding = false;
    function fold(quick) {
      if (folding) return; folding = true;
      timers.forEach(clearTimeout); events.abort(); tell();
      const done = () => { sign.remove(); follow(); after(); setTimeout(() => guard.abort(), 450); };
      if (motion.matches) { done(); return; }
      sign.classList.toggle('is-quick', quick); step('close'); at(quick ? OPENING.quick : OPENING.fold, done);
    }
    listen(document, 'keydown', () => fold(true), { signal: events.signal });
    welcome = { stop() { timers.forEach(clearTimeout); events.abort(); guard.abort(); cancelAnimationFrame(frame); marker.remove(); sign.classList.add('is-gone'); setTimeout(() => sign.remove(), 700); welcome = null; } };
  }

  // The first visit opens with a flight down over the village, once the loader has faded; a page back from the cache does not.
  // Santa's own model comes just after the page opens (he is indoors, out of sight): the note on his chair waits until it is
  // known that he cannot come.
  async function mountCabin(fly = true) {
    const run = ++generation;
    stage.dataset.state = 'loading'; stage.setAttribute('aria-busy', 'true'); progress(0);
    // (the account's copy looked at while the cabin loads, waited for at most four seconds)
    const synced = signedBefore() ? settled(bringIn(), 4000) : Promise.resolve(false);
    status.textContent = '小屋準備中……'; away.hidden = true;
    try {
      const [{ mountCabin: build }, { mountPlay }] = await Promise.all([import('./components/cabin-scene.js'), import('./components/cabin-play.js')]);
      if (run !== generation) return;
      const result = await build(stage, { onProgress: progress, onView, onTouch: (id, note) => { if (id === 'wheel' && play?.wheelOpen) play.enter('wheel'); else if (id === 'world-sign') play?.signpost(note); else if (id === 'santa') play?.chat(); else if (id === 'sleigh' && play?.canLoad) play.loadSleigh(); else if (note) play?.note(note, id); }, isCurrent: () => run === generation, fly: fly && roomy.matches });
      if (!result || run !== generation) { result?.destroy(); return; }
      guides?.destroy(); guides = mountGuides(stage);
      if (await synced) { try { found = new Set((JSON.parse(stored(FOUND)) || []).filter(id => SPOTS.includes(id))); } catch { /* as it was */ } markExplore(); }
      if (run !== generation) { result.destroy(); return; }
      cabin = result; play = mountPlay(stage, cabin, { onFound, announce: text => { status.textContent = text; }, onSanta: state => { if (state === 'away' || state === 'home') chat.setAway(state === 'away'); }, talk: chat, onSave: sendSoon, forget: () => (signedBefore() ? cloud().then(account => account.remove()) : Promise.resolve()) });
      if (found.size) cabin.repaint('sign', { stars: found.size });
      play.restore([...found]);
      stage.dataset.state = 'ready'; stage.dataset.santa = 'home'; progress(1);
      // On a phone held upright, a gentle word about turning it sideways comes first (rotate-hint.js); the welcome after.
      const arrive = () => cabin?.arrive().then(() => {
        if (run !== generation) return;
        // (a first visit: welcomed at once, the look-around arrows after the welcome has folded away)
        if (welcomeDue()) { showTip(); play?.arrived(); return; }
        stopLook = lookAround(() => { if (run === generation) { showTip(); play?.arrived(); } });
      });
      if (document.documentElement.classList.contains('is-loading')) listen(window, 'site-loader:done', arrive, { once: true }); else arrive();
      const welcome = status.textContent = '聖誕老人在屋裡烤火。點小屋就能推門進去，也可以左右轉轉，看看整座村子。';
      result.santa.then(home => {
        if (home || run !== generation) return;
        stage.dataset.santa = 'away'; away.hidden = false;
        if (status.textContent === welcome) status.textContent = '聖誕老人去餵麋鹿了，搖椅上留了一張紙條。';
      });
    } catch (error) {
      if (run !== generation) return;
      console.error('Santa cabin failed to load', error);
      stage.dataset.state = 'error'; progress(1);
      status.textContent = '這個瀏覽器無法顯示 3D 小屋，請改用其他瀏覽器再試一次。';
    } finally {
      if (run === generation) stage.setAttribute('aria-busy', 'false');
    }
  }
  teardowns.push(() => { generation++; clearTimeout(enterTimer); stopLook(); guides?.destroy(); guides = null; welcome?.stop(); play?.destroy(); play = null; cabin?.destroy(); cabin = null; });

  mountCabin();

  return () => { for (const teardown of teardowns.splice(0)) teardown({ persisted: false }); unmounting.abort(); };
}
