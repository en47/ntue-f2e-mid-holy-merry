// 不需要套件；選用測試：node --experimental-vm-modules tests/smoke.mjs
// 以可控制的 DOM / 時間替身驗證狀態轉換，不取代真實瀏覽器視覺檢查。
import realFs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// 2026-12-07 起網站是 Vite + React（docs/REACT-SHELL.md）：六頁的 HTML 檔不在了，每頁的內容是 src/pages/markup/<頁>.html，
// 標題、樣式表、body 的 class 與載入畫面主題在 src/pages/pages.json，導覽在 src/components/SiteHeader。讀舊頁面檔名時，
// 由這些真正的來源組回一份頁面（body 屬性、樣式表、頁面內容），檢查內容的測試照舊有效。
const LEGACY_PAGES = { 'index.html': 'home', 'intro.html': 'intro', 'game.html': 'game', 'wish.html': 'wish', 'vending.html': 'vending', 'santa.html': 'santa' };
async function composePage(name) {
  const meta = JSON.parse(await realFs.readFile(path.join(project, 'src/pages/pages.json'), 'utf8'))[name];
  const markup = await realFs.readFile(path.join(project, 'src/pages/markup', `${name}.html`), 'utf8');
  return `<title>${meta.title}</title>\n${(meta.preload ?? []).map(href => `<link rel="modulepreload" href="${href}">`).join('\n')}\n${meta.css.map(href => `<link rel="stylesheet" href="${href}">`).join('\n')}\n<body class="${meta.bodyClass}" data-loader="${meta.loader}">\n${markup}</body>\n`;
}
const fs = { ...realFs, readFile: async (file, ...rest) => { const legacy = typeof file === 'string' && LEGACY_PAGES[path.relative(project, file)]; return legacy ? composePage(legacy) : realFs.readFile(file, ...rest); } };
if (!vm.SourceTextModule) throw new Error('請使用 node --experimental-vm-modules tests/smoke.mjs');
// 本機引用檢查前先去掉 ?v= 快取破壞參數與 #fragment；外部協定、protocol-relative 與純片段一律跳過。
const localRef = value => {
  const file = value.split(/[?#]/)[0];
  return !file || /^(?:[a-z][a-z0-9+.-]*:|\/\/|%23)/i.test(file) ? null : file;
};

class Element {
  constructor() {
    this.children = []; this.dataset = {}; this.attributes = {}; this.listeners = {};
    this.disabled = false; this.hidden = false; this.textContent = ''; this.style = {};
    const classes = this.classes = new Set();
    this.classList = { add: (...names) => names.forEach(n => classes.add(n)), remove: (...names) => names.forEach(n => classes.delete(n)), contains: name => classes.has(name) };
  }
  set className(value) { this.classes.clear(); value.split(' ').filter(Boolean).forEach(n => this.classList.add(n)); }
  setAttribute(key, value) { this.attributes[key] = value; }
  getAttribute(key) { return this.attributes[key]; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  addEventListener(type, callback) { (this.listeners[type] ??= []).push(callback); }
  removeEventListener(type, callback) { this.listeners[type] = (this.listeners[type] ?? []).filter(cb => cb !== callback); }
  dispatchEvent(event) { (this.events ??= []).push(event); this.dispatch(event.type, event); }
  dispatch(type, event = {}) { if (type === 'click' && this.disabled) return; for (const cb of this.listeners[type] ?? []) cb({ preventDefault() {}, ...event }); }
  click() { this.dispatch('click'); }
  focus() { this.focused = true; }
  remove() { this.removed = true; }
  contains(target) { return target === this || this.children.includes(target); }
  querySelector(selector) {
    if (selector === 'button') return this.children[0];
    if (selector === '.card') return this.children.find(c => c.classList.contains('card'));
    if (selector.startsWith('.match-card')) return this.children.find(c => !c.classList.contains('is-matched') && !c.classList.contains('is-flipped'));
    return null;
  }
  setPointerCapture() {}
}
export function environment(overrides = {}) {
  let next = 0;
  const intervals = new Map(), timeouts = new Map(), frames = new Map();
  const elements = new Map();
  const element = selector => {
    if (!elements.has(selector)) elements.set(selector, new Element());
    return elements.get(selector);
  };
  const document = new Element(); document.querySelector = element; document.createElement = () => new Element();
  element('.storybook').querySelector = element;
  const window = new Element(); window.matchMedia = () => Object.assign(new Element(), {matches:false});
  const sandbox = {
    document, window, console, Intl, Date, Math, URL, TextDecoder, TextEncoder, ArrayBuffer, AbortController,
    CustomEvent: class { constructor(type, options) { this.type = type; Object.assign(this, options); } },
    setInterval: callback => { const id = ++next; intervals.set(id, callback); return id; }, clearInterval: id => intervals.delete(id),
    setTimeout: (callback, delay) => { const id = ++next; callback.delay = delay; timeouts.set(id, callback); return id; }, clearTimeout: id => timeouts.delete(id),
    performance: { now: () => 0 },
    requestAnimationFrame: callback => { const id = ++next; frames.set(id, callback); return id; }, cancelAnimationFrame: id => frames.delete(id),
  };
  const context = vm.createContext(sandbox);
  const modules = new Map();
  async function load(relative) {
    const filename = path.isAbsolute(relative) ? relative : path.join(project, relative);
    if (modules.has(filename)) return modules.get(filename);
    if (overrides[filename]) {
      const exports = overrides[filename];
      const mod = new vm.SyntheticModule(Object.keys(exports), function () { for (const [key, value] of Object.entries(exports)) this.setExport(key, value); }, { context });
      modules.set(filename, mod); await mod.link(() => {}); return mod;
    }
    const mod = new vm.SourceTextModule(await fs.readFile(filename, 'utf8'), { context, identifier: filename, initializeImportMeta: meta => { meta.url = pathToFileURL(filename).href; } });
    modules.set(filename, mod);
    await mod.link(specifier => load(specifier === 'three' ? path.join(project, 'vendor/three/build/three.module.js') : path.resolve(path.dirname(filename), specifier)));
    return mod;
  }
  async function evaluate(relative) { const mod = await load(relative); await mod.evaluate(); return mod.namespace; }
  return { sandbox, element, document, window, intervals, timeouts, frames, evaluate };
}
const results = [];
async function test(name, run) { await run(); results.push(name); console.log(`PASS ${name}`); }

await test('全部模組語法、頁面本機資源及六頁導覽（React Router）', async () => {
  async function walk(dir) {
    for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
      const filename = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(filename);
      else if (filename.endsWith('.js')) new vm.SourceTextModule(await fs.readFile(filename, 'utf8'));
    }
  }
  await walk(path.join(project, 'js'));
  // 導覽：頁首的六張吊牌對到路由的六個網址；每頁都由 React Router 載入，沒有另外的 HTML 檔。
  const header = await fs.readFile(path.join(project, 'src/components/SiteHeader/pages.js'), 'utf8'), router = await fs.readFile(path.join(project, 'src/router.jsx'), 'utf8');
  const ROUTES = { home: '/', intro: '/intro', game: '/game', wish: '/wish', vending: '/vending', santa: '/santa' };
  for (const [name, route] of Object.entries(ROUTES)) {
    assert.ok(header.includes(`['${route}', '`), `${name} 在導覽裡`);
    if (route !== '/') assert.ok(router.includes(`path: '${route.slice(1)}'`), `${route} 是路由`);
    await assert.rejects(realFs.access(path.join(project, `${name === 'home' ? 'intro' : name}.html`)), `${name} 沒有舊的 HTML 檔`);
  }
  assert.ok(router.includes("{ index: true, lazy: page(() => import('./pages/Home.jsx')) }") && router.includes("path: '*'"), 'Home is the index; anything else is the not-found page');
  // 每頁的內容：本機資源都存在（/ 開頭的是路由）、ID 不重複；index.html 是 Vite 的入口。
  const shell = await realFs.readFile(path.join(project, 'index.html'), 'utf8');
  assert.ok(shell.includes('<div id="root"></div>') && shell.includes('<script type="module" src="/src/main.jsx"></script>') && shell.includes('<script src="/js/site-loader.js"></script>'));
  for (const name of Object.keys(ROUTES)) {
    const html = await realFs.readFile(path.join(project, 'src/pages/markup', `${name}.html`), 'utf8');
    assert.ok(!/site-header|site-footer|music-widget|info-dialog/.test(html), `${name}: the frame is React's, not the page's`);
    for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
      const file = localRef(match[1]);
      if (!file) continue;
      if (Object.values(ROUTES).includes(file)) continue;
      await fs.access(path.resolve(project, file.replace(/^\//, '')));
    }
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
    assert.equal(new Set(ids).size, ids.length, `${name}: duplicate IDs`);
  }
});
await test('快取版本：管理頁、兩個遊戲文件與 Game 頁的 iframe 版本都對應目前檔案內容（其餘由 Vite 依內容命名）', async () => {
  const { PAGES, stamp } = await import(pathToFileURL(path.join(project, 'scripts/stamp-modules.mjs')).href);
  for (const page of PAGES) {
    const html = await fs.readFile(path.join(project, page), 'utf8');
    assert.equal(html, await stamp(html, page), `${page} 的版本過期，請執行 node scripts/stamp-modules.mjs`);
  }
  const adminMap = JSON.parse((await fs.readFile(path.join(project, 'admin.html'), 'utf8')).match(/<script type="importmap">(.*)<\/script>/)[1]).imports;
  for (const file of ['firebase-client', 'firebase-client-core', 'wish-repository-core']) assert.match(adminMap[`./js/services/${file}.js`], /\?v=[0-9a-f]{10}$/);
  // The matching game is its own document inside an iframe, so it needs its own versions or phones keep the old game.
  const matching = await fs.readFile(path.join(project, 'games/christmas-matching.html'), 'utf8');
  assert.ok(PAGES.includes('games/christmas-matching.html'));
  assert.match(JSON.parse(matching.match(/<script type="importmap">(.*)<\/script>/)[1]).imports['../js/games/game2-matching.js'], /\?v=[0-9a-f]{10}$/);
  assert.match(matching, /src="\.\.\/js\/games\/game2-embed\.js\?v=[0-9a-f]{10}"/);
  // Both games are iframes; their URLs and the flying game's own files change with their content.
  const host = await fs.readFile(path.join(project, 'game.html'), 'utf8');
  for (const frame of ['vendor/game1-frameless/index.html', 'games/christmas-matching.html']) assert.match(host, new RegExp(`src="${frame.replaceAll('.', '\\.')}\\?v=[0-9a-f]{10}"`), frame);
  const flying = await fs.readFile(path.join(project, 'vendor/game1-frameless/index.html'), 'utf8');
  for (const file of ['style.css', 'rules.js', 'game.js']) assert.match(flying, new RegExp(`="${file.replace('.', '\\.')}\\?v=[0-9a-f]{10}"`), file);
  // A page's own stylesheets are linked when it opens, with the build's mark.
  const legacy = await fs.readFile(path.join(project, 'src/components/LegacyPage/LegacyPage.jsx'), 'utf8');
  assert.ok(legacy.includes('link.href = `/${href}?v=${__BUILD__}${fresh}`;') && legacy.includes("sheets.forEach(({ link }) => link.remove())"));
});
await test('Firebase 模擬器：只有本機主機名稱啟用，且一定換成 demo 專案', async () => {
  const { localEmulatorTarget, createFirebaseClients } = await import(pathToFileURL(path.join(project, 'js/services/firebase-client-core.js')).href);
  for (const host of ['localhost', '127.0.0.1']) { const target = localEmulatorTarget(host); assert.match(target.config.projectId, /^demo-/); assert.equal(target.emulator.firestorePort, 8080); assert.equal(target.emulator.authPort, 9099); assert.doesNotThrow(() => createFirebaseClients({}, target.config, '(default)', target.emulator)); }
  for (const host of ['holymerry.web.app', 'holymerry.firebaseapp.com', 'me666good.github.io', 'localhost.example.com', '127.0.0.1.example.com', '', undefined]) assert.equal(localEmulatorTarget(host), null, String(host));
  assert.throws(() => createFirebaseClients({}, { projectId: 'holymerry' }, '(default)', { host: '127.0.0.1' }), /demo project/);
});
await test('Wish 壓縮模型：網頁載入壓縮檔、雜湊正確、原始 GLB 保留', async () => {
  const scene = await fs.readFile(path.join(project, 'js/components/wish-scene.js'), 'utf8');
  assert.ok(scene.includes("`wish-${id}-${phoneModels() ? 'phone' : 'web'}.glb`") && scene.includes('setMeshoptDecoder'));
  for (const [name, limit] of [['wish-tree-web', 3e6], ['wish-elf-web', 2e6]]) {
    const bytes = await fs.readFile(path.join(project, `assets/models/${name}.glb`)), meta = JSON.parse(await fs.readFile(path.join(project, `assets/models/${name}.json`), 'utf8'));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), meta.sha256); assert.ok(bytes.length < limit, name);
  }
  for (const name of ['wish-tree', 'wish-elf-original']) await fs.access(path.join(project, `assets/models/${name}.glb`));
  const elf = await fs.readFile(path.join(project, 'assets/models/wish-elf-web.glb')), data = JSON.parse(elf.toString('utf8', 20, 20 + elf.readUInt32LE(12)).trim());
  assert.equal(data.skins[0].joints.length, 65); assert.equal(data.animations.length, 1);
});
await test('市集雪球：只在整條街都在畫面上時、販賣機之後掛上、離開時收掉；小精靈的臉是獨立紙片', async () => {
  const read = file => fs.readFile(path.join(project, file), 'utf8');
  const [snow, scene, page, art] = await Promise.all(['js/components/vending-snowball.js', 'js/components/vending-scene.js', 'js/vending.js', 'js/components/vending-square-art.js'].map(read));
  assert.ok(snow.includes('world.stops === 1') && snow.includes("if (gone || world.stops !== 1) return;"), 'A phone held upright gets no snowballs, not even their paper');
  assert.ok(page.indexOf('mountSnowballs(world') > page.indexOf('watchMachine();') && page.includes('snow?.destroy()'), 'Mounted after the machine (its taps come first), destroyed with the page');
  assert.ok(scene.includes('elves,') && (scene.match(/face: false/g) ?? []).length === 3 && art.includes('export const elfFace'));
});
await test('手機輕量模型：雜湊正確、比網頁版小、四頁在手機上改讀', async () => {
  for (const [phone, web] of [['reindeer-phone', 'reindeer-web'], ['santa-dance-phone', 'santa-dance-web'], ['santa-new-phone', 'santa-new'], ['wish-tree-phone', 'wish-tree-web'], ['wish-elf-phone', 'wish-elf-web']]) {
    const bytes = await fs.readFile(path.join(project, `assets/models/${phone}.glb`)), meta = JSON.parse(await fs.readFile(path.join(project, `assets/models/${phone}.json`), 'utf8')), full = await fs.stat(path.join(project, `assets/models/${web}.glb`));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), meta.sha256, phone); assert.ok(bytes.length < full.size * .9, `${phone} lighter than ${web}`);
  }
  const read = file => fs.readFile(path.join(project, file), 'utf8');
  const [home, game, wish, cabin] = await Promise.all(['js/components/characters-scene.js', 'js/game-hero.js', 'js/components/wish-scene.js', 'js/components/cabin-scene.js'].map(read));
  assert.ok(home.includes('santa-dance-phone.glb') && home.includes('reindeer-phone.glb') && game.includes('santa-new-phone.glb') && wish.includes("phoneModels() ? 'phone' : 'web'") && cabin.includes('reindeer-phone.glb'));
  assert.ok(home.includes('HOME_BOUNDS[view.id]'), 'Home reads its dance bounds instead of measuring every pose on load');
});
await test('Santa 小屋：壓縮坐姿模型、封閉紙雕小屋與聖誕村、屋外環視與走進屋內 360°、排隊 Loading 跟著真實進度', async () => {
  const gltf = async name => { const glb = await fs.readFile(path.join(project, `assets/models/${name}.glb`)); return { bytes: glb, data: JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)).trim()) }; };
  const source = await gltf('santa-seated'), web = await gltf('santa-seated-web'), meta = JSON.parse(await fs.readFile(path.join(project, 'assets/models/santa-seated-web.json'), 'utf8'));
  assert.equal(createHash('sha256').update(web.bytes).digest('hex'), meta.sha256); assert.ok(web.bytes.length < 2e6 && web.bytes.length < source.bytes.length / 5);
  assert.deepEqual(web.data.skins[0].joints.map(index => web.data.nodes[index].name), source.data.skins[0].joints.map(index => source.data.nodes[index].name), 'The skeleton the code turns must survive compression');
  const scene = await fs.readFile(path.join(project, 'js/components/cabin-scene.js'), 'utf8'), art = await fs.readFile(path.join(project, 'js/components/cabin-art.js'), 'utf8'), entry = await fs.readFile(path.join(project, 'js/santa.js'), 'utf8');
  assert.ok(scene.includes('santa-seated-web.glb') && !scene.includes("santa-seated.glb'") && scene.includes('setMeshoptDecoder'));
  assert.ok(scene.includes('maxYaw: .24') && scene.includes('maxPitch: .1'), 'Head turns stay small: larger angles crease the beard');
  assert.ok(scene.includes('prefers-reduced-motion') && scene.includes('forceContextLoss') && scene.includes('IntersectionObserver') && !scene.includes('innerHTML'));
  assert.ok(entry.includes('export function mount() {') && entry.includes('teardowns.push(') && entry.includes('dataset.progress'), 'Mounted and unmounted by its React page; the loader follows the real progress');
  assert.ok(art.includes('export const BOARDS') && art.includes('paper-props.js') && !art.includes('innerHTML'));
  const html = await fs.readFile(path.join(project, 'santa.html'), 'utf8'), loader = await fs.readFile(path.join(project, 'js/site-loader.js'), 'utf8');
  assert.ok(html.includes(">Santa's Cabin</h1>") && html.includes('class="cabin-gesture" type="button" aria-label=') && html.includes('data-santa-placeholder'));
  assert.ok(html.includes('id="cabin-back"') && html.includes('class="cabin-explore"') && scene.includes("setView('inside')") && scene.includes('setView(spot)') && scene.includes('reindeer-web.glb'), 'Every corner of the yard can be reached by tapping it or from the keyboard list');
  const play = await fs.readFile(path.join(project, 'js/components/cabin-play.js'), 'utf8');
  assert.equal((art.match(/\{ id: '(mailbox|reindeer|snowman|stable)', name:/g) ?? []).length, 4, 'Four corners to explore');
  assert.ok(!/\bELF\b|flyElf|id: 'elf'/.test(art + scene + play) && !html.includes('data-spot="elf"'), 'The Santa page has no elf; the Wish elf is untouched');
  assert.ok(play.includes('onFound') && play.includes("event.detail === 0") && !play.includes('innerHTML'), 'Every game can also be played with Enter, and never writes HTML');
  const { WARDROBE, PLACES: WARDROBE_PLACES, COMBOS } = await import(pathToFileURL(path.join(project, 'js/components/cabin-wardrobe.js')).href);
  assert.equal(WARDROBE.length, 21, 'Twenty-one accessories'); assert.deepEqual(Object.keys(WARDROBE_PLACES), ['head', 'neck', 'face', 'hand']);
  assert.ok(WARDROBE.every(item => WARDROBE_PLACES[item.place] && (item.thumb || item.icon) && typeof item.draw === 'function') && COMBOS.every(combo => Object.entries(combo.needs).every(([place, id]) => WARDROBE.some(item => item.id === id && item.place === place))), 'Every accessory has a place and a picture; every party piece uses real accessories');
  const dressing = await fs.readFile(path.join(project, 'js/components/cabin-snowman.js'), 'utf8'), sounds = await fs.readFile(path.join(project, 'js/components/cabin-sound.js'), 'utf8');
  assert.ok(!dressing.includes('setPointerCapture') && dressing.includes("'click'") && dressing.includes('ResizeObserver') && dressing.includes('events.abort()') && !dressing.includes('innerHTML'), 'Dress-up is a tap (or Enter) on an accessory, keeps its buttons on the snowman and lets go of every listener');
  assert.ok(sounds.includes("dataset.music === 'playing'") && !sounds.includes('.mp3'), 'Yard sounds are made on the spot and stay silent while the music is off');
  const feeding = await fs.readFile(path.join(project, 'js/components/cabin-feed.js'), 'utf8');
  assert.ok(feeding.includes('cabin.mouthRect()') && feeding.includes("'refuse'") && feeding.includes('full(progress)') && feeding.includes('events.abort()') && !feeding.includes('innerHTML') && scene.includes('const MOUTH') && !scene.includes("kind === 'sleep'"), 'Food goes to his mouth, gingerbread is refused, five meals fill him until tomorrow; he never droops off to sleep');
  const santaCss = await fs.readFile(path.join(project, 'css/santa.css'), 'utf8'), paperUi = await fs.readFile(path.join(project, 'js/components/cabin-paper.js'), 'utf8');
  assert.ok(entry.includes('mountCabinPaper(') && paperUi.includes('paperFilter') && paperUi.includes('ResizeObserver') && ['note', 'tag', 'letter', 'wood'].every(name => paperUi.includes(`${name}: [`)) && !santaCss.includes('border-image') && santaCss.includes('.cabin[data-paper] :where('), 'Every box of words in the yard is one whole sheet of paper drawn at its own size (no sliced seams), with a plain fallback until the paper is ready');
  const hoisting = await fs.readFile(path.join(project, 'js/components/cabin-pulley.js'), 'utf8');
  assert.ok(hoisting.includes('setPointerCapture') && hoisting.includes("['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'Enter', ' ']") && hoisting.includes('12/24 夜班：禮物已分類') && hoisting.includes('state.locked') && hoisting.includes("accepts: id => id === 'handle'") && hoisting.includes('events.abort()') && !hoisting.includes('innerHTML') && scene.includes('rise / HOIST.radius') && scene.includes('rise / WINCH.spool') && scene.includes('placeHoist'), 'The winch turns only with its crank fitted (by hand, or arrow keys), the pulley and spool turn by the rope they wind, and the note waits in the drawer behind the bale');
  const { WORLD } = await import(pathToFileURL(path.join(project, 'js/components/cabin-world.js')).href), adrift = WORLD.filter(board => !board.at && !board.rig && !board.texture).map(board => board.id);
  assert.deepEqual(adrift, [], 'Every village board starts somewhere: one without a place waits at the origin, inside the cabin');
  assert.ok(scene.includes("sheets.get('balloon-green')"), 'The single green balloon is moved too, not left behind');
  const chat = await fs.readFile(path.join(project, 'js/components/cabin-chat.js'), 'utf8'), backdrop = await fs.readFile(path.join(project, 'js/components/cabin-backdrop.js'), 'utf8');
  assert.ok(entry.includes('mountCabinChat(stage, { onOpen: () => play?.chat()') && entry.includes("else if (id === 'santa') play?.chat();") && chat.includes('input.disabled = true') && chat.includes('form.hidden = true') && chat.includes("'from-santa'".slice(1, -1)) && !chat.includes('innerHTML') && santaCss.includes('.cabin-stage[data-view="inside"]:not(.is-walking) .cabin-chat') && santaCss.includes('.cabin-chat.is-folded .chat-card { display: none; }'), 'Santa\'s portrait waits in the room\'s corner; tapped (or Santa tapped) it opens his preset talk, the writing line kept hidden and off for an AI reply later');
  assert.ok(!backdrop.includes('cabin-sun') && !scene.includes('--cabin-turn') && scene.includes('sprite.position.set(-27.5'), 'The sun rises behind the far mountains in the 3D scene instead of sliding on the page behind it');
  const village = await fs.readFile(path.join(project, 'js/components/cabin-world.js'), 'utf8');
  for (const id of ['wish-post', 'wheel', 'horse', 'lighthouse', 'world-sign', 'ski-mountain', 'game-sign']) assert.ok(village.includes(`id: '${id}'`), `The village has its ${id}`);
  assert.ok(!village.includes('innerHTML') && !village.includes("from 'three'"), 'The village is paper art only; the scene builds it');
  assert.ok(art.includes("wall('front-out'") && art.includes("wall('front-in'") && art.includes("rig: 'door'") && art.includes('export const ROOM_PROPS'), 'The house is closed, with a door that opens and things to tap inside');
  assert.ok(scene.includes('turn: Infinity') && scene.includes('function walk(') && scene.includes('world.visible') && scene.includes('away.heading'), 'Inside turns all the way round; walking out faces the way you came in');
  assert.ok(scene.includes("walk('fly'") && entry.includes("'site-loader:done'") && entry.includes('async function mountCabin(fly = true)'), 'The first visit flies down over the village once the loader is gone; a page from the cache does not');
  const cottage = await fs.readFile(path.join(project, 'js/components/wish-cottage.js'), 'utf8');
  assert.ok(cottage.includes("invite.href = '/santa'"), 'The Wish cottage is the same house: whoever answers asks you in');
  const loaderCss = await fs.readFile(path.join(project, 'css/loader.css'), 'utf8'), trek = loaderCss.slice(loaderCss.indexOf('.loader-trek'), loaderCss.indexOf('@media (max-width: 480px)'));
  assert.ok(loader.includes("'#cabin-stage'") && loader.includes('dataset.progress') && loader.includes('trek-step'), 'The footprints fill in with the real download');
  const frames = [...trek.matchAll(/@keyframes trek-[\w-]+ \{(.*)\}$/gm)].map(match => match[1]), properties = frames.flatMap(body => [...body.matchAll(/([\w-]+):/g)].map(match => match[1]));
  assert.ok(frames.length >= 6 && properties.every(name => name === 'transform' || name === 'opacity') && loaderCss.includes('prefers-reduced-motion: reduce) { .site-loader * { animation: none'), 'The walk only animates transform and opacity, so it keeps moving while the page is busy; reduced motion stills it');
  assert.ok((await fs.readFile(path.join(project, 'js/data/heading-glyphs.js'), 'utf8')).includes('santas-cabin'));
});
await test('Santa 紙板預先畫成 WebP：圖片對應目前畫法、手機用小套、只有大螢幕飛行、看不到的稍後才載', async () => {
  const { cabinCuts, SETS } = await import(pathToFileURL(path.join(project, 'scripts/build-cabin-boards.mjs')).href);
  const manifest = JSON.parse(await fs.readFile(path.join(project, 'docs/CABIN-BOARDS.json'), 'utf8')), cuts = await cabinCuts();
  assert.deepEqual(manifest.sets, SETS);
  for (const cut of cuts) {
    const entry = manifest.files[cut.file];
    assert.ok(entry, `少了 images/cabin/${cut.file}，請執行 node scripts/build-cabin-boards.mjs`);
    assert.equal(entry.fingerprint, cut.fingerprint, `images/cabin/${cut.file} 的畫法已變更，請執行 node scripts/build-cabin-boards.mjs`);
    assert.equal(createHash('sha256').update(await fs.readFile(path.join(project, 'images/cabin', cut.file))).digest('hex'), entry.sha256, `images/cabin/${cut.file} 與清單雜湊不符`);
  }
  const files = (await Promise.all(Object.keys(SETS).map(async set => (await fs.readdir(path.join(project, 'images/cabin', set))).map(name => `${set}/${name}`)))).flat();
  assert.deepEqual(files.sort(), cuts.map(cut => cut.file).sort(), 'images/cabin 只放清單上的圖片');
  assert.deepEqual(Object.keys(manifest.files).sort(), cuts.map(cut => cut.file).sort());
  const { CUTS } = await import(pathToFileURL(path.join(project, 'js/data/cabin-cuts.js')).href), names = [...new Set(cuts.map(cut => cut.name))];
  assert.deepEqual(CUTS.sets, SETS); assert.deepEqual(Object.keys(CUTS.sheets).sort(), names.sort());
  for (const name of names) assert.equal(CUTS.sheets[name], createHash('sha256').update(Object.keys(SETS).map(set => manifest.files[`${set}/${name}.webp`].sha256).join()).digest('hex').slice(0, 10), `${name} 的網址版本過期`);
  for (const name of ['sign--stars-4', 'mailbox--open-true', 'mailbox--read-true', 'mailbox-flag', 'barn-drawer-inside--taken-true', 'trough--eaten-true', 'trough--eaten-true--taken-true', 'snow-pile--dug-true', 'smoke', 'hoist-bale', 'hoist-crank', 'outfit-red-scarf']) assert.ok(names.includes(name), `${name} 也事先畫好`);
  assert.ok(names.filter(name => name.startsWith('outfit-')).length === 21, 'Every accessory has its picture');
  const scene = await fs.readFile(path.join(project, 'js/components/cabin-scene.js'), 'utf8'), paint = await fs.readFile(path.join(project, 'js/components/cabin-paint.js'), 'utf8'), entry = await fs.readFile(path.join(project, 'js/santa.js'), 'utf8');
  assert.ok(!scene.includes('paperFilter') && !scene.includes('XMLSerializer') && scene.includes('cutBoard(') && paint.includes('return paintBoard(board, CUTS.sets[set], state)'), 'The scene only loads pictures; a missing or broken one is cut in the browser instead');
  assert.ok(paint.includes("quality >= .9 ? 'hi' : quality > .6 ? 'large' : 'small'") && scene.includes('cutSet('), 'Retina and large screens get the finest set, phones the smallest');
  assert.ok(Object.values(manifest.files).every(entry => entry.width <= 4096 && entry.height <= 4096), 'No picture is wider or taller than 4096 pixels');
  const peaks = manifest.files['hi/peaks-back.webp'], sign = manifest.files['hi/sign.webp'];
  assert.ok(peaks.width >= 4000 && sign.width === 1050, 'Far scenery is cut as fine as it shows on a large screen; the house keeps its own fineness');
  assert.ok(scene.includes("matchMedia('(pointer: fine)').matches ? 2 : 1.5") && scene.includes('Math.min(devicePixelRatio || 1, sharpest)'), 'A desktop draws the scene at up to 2×, phones at 1.5×');
  assert.ok(entry.includes("(min-width: 1100px) and (min-height: 650px) and (hover: hover) and (pointer: fine)") && entry.includes('fly: fly && roomy.matches'), 'The arrival flight is only for a large desktop window');
  assert.ok(scene.indexOf('const santaReady = loadSanta()') > scene.indexOf('ready = true; frameView();') && scene.includes('boardInSight(board, sweep)') && scene.includes('!roomIn'), 'Santa, the room and what the first view cannot see come after the page opens; walking in waits for the room');
  assert.ok(entry.includes('result.santa.then('), 'The note on the empty chair waits until Santa is known not to come');
});
await test('Santa 手機版：觸控按鈕至少 44px、橫拿手機改右側窄欄、看不到的模型不畫、面板讓開音樂按鈕', async () => {
  const css = await fs.readFile(path.join(project, 'css/santa.css'), 'utf8'), scene = await fs.readFile(path.join(project, 'js/components/cabin-scene.js'), 'utf8'), entry = await fs.readFile(path.join(project, 'js/santa.js'), 'utf8');
  const block = query => { const start = css.indexOf(`@media ${query} {`); assert.ok(start >= 0, `少了 @media ${query}`); return css.slice(start, css.indexOf('\n}', start)); };
  const coarse = block('(pointer: coarse)');
  for (const selector of ['.cabin-back', '.wardrobe-tabs button', '.wardrobe-reset', '.hoist-hook', '.hoist-release', '.cabin-letter-close', '.chat-fold', '.chat-close', '.chat-ask', '.chat-send']) assert.ok(coarse.includes(selector), `${selector} 在觸控螢幕上至少 44px`);
  assert.ok(coarse.includes('min-width: 44px; min-height: 44px'));
  const sideways = block('(orientation: landscape) and (max-height: 500px)');
  assert.ok(sideways.includes('.cabin { height: 100svh; }') && sideways.includes('.feed-tray { left: auto; right: 5.4rem; top: auto; bottom: .6rem; translate: none; flex-direction: row; align-items: flex-end; }') && sideways.includes('.wardrobe {') && sideways.includes('.cabin-chat {'), 'A phone held sideways gets the whole screen, the wardrobe down the right side and the food tray along the bottom, clear of the music button');
  assert.ok(entry.includes("matchMedia('(orientation: landscape) and (max-height: 500px)')") && entry.includes('fitSideways()'), 'Opening a corner sideways scrolls the cabin fully into view');
  assert.ok(/\.wardrobe \{[^}]*bottom: 5\.4rem/.test(css) && css.includes('.wardrobe-reset { margin-right: 3.8rem; }'), 'The wardrobe stays clear of the music button');
  assert.ok(scene.includes("chair.visible = indoorView(view) || trip?.direction === 'in' || trip?.direction === 'out'") && scene.includes("const indoorView = name => name === 'inside' || VIEWS[name]?.room === true") && scene.includes('reindeerHolder.visible = frustum.intersectsSphere(reindeerBounds)'), 'Santa is drawn only around the room and the reindeer only while in view');
});
await test('Santa 屋內：近看壁爐（添柴、風箱、火勢）、HOLY MERRY 書櫃與燙金書脊隨火光發亮', async () => {
  const { BOOKCASE, LETTER_BOOKS, SHELF_LAYOUT, BOOK_SHEETS, ROOM_SPOTS, ROOM_PROPS } = await import(pathToFileURL(path.join(project, 'js/components/cabin-art.js')).href);
  assert.equal(LETTER_BOOKS.map(book => book.letter).join(''), 'HOLYMERRY', 'The books spell the site name');
  assert.equal(LETTER_BOOKS.filter(book => book.gold).map(book => book.letter).join(''), 'OMERR', 'Five gold spines, four letters: M, O, E and both R books');
  const [first, second] = LETTER_BOOKS.filter(book => book.letter === 'R');
  assert.ok(first.colour === second.colour && first.w === second.w && first.h === second.h, 'The two R books are two volumes bound alike, so either will do');
  assert.equal(SHELF_LAYOUT.slots.length, 4); assert.ok(SHELF_LAYOUT.slots.every(x => x > 0 && x < SHELF_LAYOUT.santa && SHELF_LAYOUT.santa < BOOKCASE.width), 'Four empty places left of the SANTA picture book, inside the bookcase');
  assert.ok(BOOK_SHEETS.some(sheet => sheet.id === 'santa-book') && LETTER_BOOKS.every(book => BOOK_SHEETS.some(sheet => sheet.id === book.id)), 'Every book spine is a cut picture');
  assert.ok(['hearth', 'shelf'].every(id => ROOM_SPOTS.some(spot => spot.id === id))); assert.ok(!ROOM_PROPS.some(prop => prop.id === 'fireplace' || prop.id === 'bookshelf'), 'The hearth and the bookcase are places to step up to, not just a caption');
  const { cabinGlyphs } = await import(pathToFileURL(path.join(project, 'js/data/cabin-glyphs.js')).href);
  assert.ok([...'HOLYMERSANT'].every(char => cabinGlyphs[char]?.d), 'Every letter on the books comes from the display face');
  const scene = await fs.readFile(path.join(project, 'js/components/cabin-scene.js'), 'utf8'), hearth = await fs.readFile(path.join(project, 'js/components/cabin-hearth.js'), 'utf8'), entry = await fs.readFile(path.join(project, 'js/santa.js'), 'utf8'), html = await fs.readFile(path.join(project, 'santa.html'), 'utf8');
  assert.ok(scene.includes('hearthAdd()') && scene.includes('blow()') && scene.includes("golden.has(id) ? gleaming : 0") && scene.includes('const gleaming = hearth.lit ?') && scene.includes('fire.intensity = hearth.lit ? 2.2 + flicker * .4 + warmth'), 'One fire level drives the flames, the firelight and the gold spines\' gleam, once it is lit');
  assert.ok(scene.includes('roomAway') && scene.includes('function back()') && scene.includes("event.preventDefault(); back();"), 'Stepping back from the hearth faces the room as before, one step at a time');
  assert.ok(hearth.includes('setPointerCapture') && hearth.includes("event.key !== 'Enter'") && hearth.includes('events.abort()') && hearth.includes('cabin.bellows(0)') && !hearth.includes('innerHTML'), 'Logs and bellows work by pointer and keyboard and let go of everything on leaving');
  assert.ok(/ROOMS = \[[^\]]*'hearth'[^\]]*'shelf'/.test(entry) && entry.includes("'← 回到房間'") && entry.includes('cabin?.back()') && entry.includes('!event.defaultPrevented'), 'The back button and Escape step back from the hearth to the room');
  assert.ok(html.includes('data-spot="hearth"') && html.includes('data-spot="shelf"'), 'The hearth and the bookcase can be reached from the keyboard list');
});
await test('Santa 屋內：書桌抽信、開信、翻面、蓋郵戳、火漆封回信，信件全為虛構', async () => {
  const { DESK, ROOM_SPOTS, BOARDS } = await import(pathToFileURL(path.join(project, 'js/components/cabin-art.js')).href);
  const { DESK_LETTERS, REPLY } = await import(pathToFileURL(path.join(project, 'js/data/cabin-letters.js')).href);
  assert.ok(ROOM_SPOTS.some(spot => spot.id === 'desk') && BOARDS.some(board => board.id === 'desk') && !BOARDS.some(board => board.id === 'lamp-table'), 'The side table became the writing desk');
  assert.deepEqual(Object.keys(DESK.items), ['outbox', 'stamp', 'stack', 'seal', 'cup', 'lamp', 'drawer'], 'The things on the desk, and the shallow drawer over the kneehole');
  assert.ok(Object.values(DESK.items).every(([x0, y0, x1, y1]) => x0 >= 0 && x1 <= 1 && x0 < x1 && y0 >= 0 && y1 <= 1 && y0 < y1), 'Every place on the desk lies on its sheet');
  assert.ok(DESK_LETTERS.length >= 4 && DESK_LETTERS.every(letter => letter.id && letter.body && letter.back?.sign && ['n', 'k', 'h'].includes(letter.back.hand)) && REPLY.body, 'Each letter has a back signed in one of several hands');
  assert.ok(new Set(DESK_LETTERS.map(letter => letter.back.sign)).size >= 3, 'More than one person signs for the letters');
  const desk = await fs.readFile(path.join(project, 'js/components/cabin-desk.js'), 'utf8'), data = await fs.readFile(path.join(project, 'js/data/cabin-letters.js'), 'utf8');
  assert.ok(!/firebase|wish-repository|publicWishes|localStorage/.test(desk + data), 'The desk never reads the Wish page or anyone’s real letters');
  assert.ok(desk.includes('setPointerCapture') && desk.includes('desk.sealed.push(id)') && desk.includes('desk.marked.push(id)') && desk.includes('desk.sent.push(entry.id)') && desk.includes('events.abort()') && !desk.includes('innerHTML'), 'A reply is sealed and postmarked by dragging or Enter, then sent; all kept in the progress record, every listener let go');
  const entry = await fs.readFile(path.join(project, 'js/santa.js'), 'utf8'), html = await fs.readFile(path.join(project, 'santa.html'), 'utf8');
  assert.ok(/ROOMS = \[[^\]]*'desk'/.test(entry) && html.includes('data-spot="desk"'));
});
await test('Santa 屋內：音樂盒上發條（棘輪、越轉越慢、原創旋律只在網站音樂關著時響）與雪花球搖晃沉澱', async () => {
  const { ROOM_SPOTS, BOARDS, ROOM_RIGS } = await import(pathToFileURL(path.join(project, 'js/components/cabin-art.js')).href);
  assert.ok(['musicbox', 'globe'].every(id => ROOM_SPOTS.some(spot => spot.id === id)) && ROOM_RIGS.turntable && BOARDS.some(board => board.id === 'musicbox-scene' && board.clones === 2), 'The music box turns two crossed cut-outs on a rig of its own');
  const scene = await fs.readFile(path.join(project, 'js/components/cabin-scene.js'), 'utf8'), box = await fs.readFile(path.join(project, 'js/components/cabin-musicbox.js'), 'utf8'), globe = await fs.readFile(path.join(project, 'js/components/cabin-globe.js'), 'utf8'), sounds = await fs.readFile(path.join(project, 'js/components/cabin-sound.js'), 'utf8');
  assert.ok(scene.includes('musicbox.energy - delta / 26') && scene.includes('!musicbox.held') && scene.includes('Math.PI * 6'), 'Three turns wind it fully; it runs down over time, not while a hand holds the key');
  assert.ok(box.includes('if (delta > 0) wind(delta)') && box.includes('is-resisting') && box.includes("'ArrowRight'") && box.includes('events.abort()'), 'Only clockwise winds it (the ratchet holds the other way), arrow keys and Enter work too');
  assert.ok(sounds.includes('const boxReady = () => !on()') && sounds.includes("const TUNE = [") && !/\.mp3|\.ogg|jingle bells|silent night/i.test(sounds), 'The tune is written here and plays only while the site music is off');
  // Each ending has its own song, old Christmas songs written out as notes in a data file (no recording, no file to fetch).
  const songs = await fs.readFile(path.join(project, 'js/data/cabin-songs.js'), 'utf8'), { SONGS } = await import(pathToFileURL(path.join(project, 'js/data/cabin-songs.js')).href);
  assert.ok(['A', 'B', 'C', 'truth'].every(kind => SONGS[kind]?.notes.length > 8 && SONGS[kind].beat > 0) && !/\.mp3|\.ogg|\.wav|https?:/.test(songs) && sounds.includes('song(name)') && sounds.includes('function duck(down)'), 'Every ending plays its own song, written out as notes; the site music is faded down meanwhile');
  assert.ok(globe.includes('cabin.showGlobe(false)') && globe.includes('cabin.showGlobe(true)') && globe.includes('now - stirred > 100') && globe.includes('ground(flake.x)') && globe.includes('cancelAnimationFrame(frame)'), 'The shaken globe stands in for the one on the mantel and gives it back; snow is stirred in measure and settles on the mound');
  const entry = await fs.readFile(path.join(project, 'js/santa.js'), 'utf8'), html = await fs.readFile(path.join(project, 'santa.html'), 'utf8');
  assert.ok(entry.includes("'musicbox', 'globe'") && html.includes('data-spot="musicbox"') && html.includes('data-spot="globe"'));
});
await test('Santa 隱藏故事 P4：聖誕老人出門（固定規則）、MORE SANTA 書櫃解謎與轉開', async () => {
  const play = await fs.readFile(path.join(project, 'js/components/cabin-play.js'), 'utf8'), books = await fs.readFile(path.join(project, 'js/components/cabin-books.js'), 'utf8'), scene = await fs.readFile(path.join(project, 'js/components/cabin-scene.js'), 'utf8'), chat = await fs.readFile(path.join(project, 'js/components/cabin-chat.js'), 'utf8');
  assert.ok(play.includes('santaGoes({ used: used.size') && play.includes("onUse: () => use('hearth')") && play.includes("onUse: () => use('desk')") && play.includes('say(BELLS)') && play.includes('say(GOING)'), 'Santa goes out by a fixed rule after things are used in the room (the reindeer\'s bells first), never by the chat');
  assert.ok(!/santaGoes|solved\(|moveBook/.test(chat), 'The chat cannot move the story');
  assert.ok(books.includes('const home = cabin.santaHome') && books.includes('button.disabled = home || done') && books.includes('solved(shelf)') && books.includes("'需要提示嗎？'") && books.includes('真的要看答案嗎？'), 'Books stay put while Santa is home; MORE is checked by the rules; hints come one at a time and the answer only when asked twice');
  assert.ok(books.includes('setPointerCapture') && books.includes("event.key === 'Escape' && picked >= 0") && books.includes('events.abort()') && !books.includes('innerHTML'), 'Drag or tap-then-place, Escape puts a picked book back, every listener let go');
  assert.ok(scene.includes("restyle('decor-coat', { coat: false })") && scene.includes('story.scripted = true') && scene.includes('if (!santaModel || story.away) return false') && scene.includes('storyTimers.forEach(clearTimeout)'), 'Going out: the coat leaves its peg, the controls wait for the little scene, an empty chair cannot be talked to, timers go with the page');
  assert.ok(scene.includes("restyle('back', open ? { secret: true } : undefined)") && scene.includes("secret.visible = story.open > 0 && (indoorView(view) || Boolean(trip && trip.direction !== 'fly'));"), 'The back wall opens behind the bookcase, and the little room is drawn only from indoors (and on the walk through the front door)');
  const { SECRET, BOOKCASE } = await import(pathToFileURL(path.join(project, 'js/components/cabin-art.js')).href);
  assert.ok(SECRET.left >= BOOKCASE.left && SECRET.left + SECRET.width <= BOOKCASE.left + BOOKCASE.width, 'The doorway is hidden behind the closed bookcase');
  const paint = await fs.readFile(path.join(project, 'js/components/cabin-paint.js'), 'utf8');
  assert.ok(paint.includes("'decor-coat': [{ coat: false }]") && paint.includes('back: [{ secret: true }]'), 'The coatless wall and the opened wall are cut ahead');
});
await test('Santa 隱藏故事 P5：書櫃後的小房間、第一次反轉、聖誕老人回來，與前後呼應的線索', async () => {
  const { BOARDS, ROOM_SPOTS, SUBSTITUTES } = await import(pathToFileURL(path.join(project, 'js/components/cabin-art.js')).href);
  const { NAMES, RULES, NOTES } = await import(pathToFileURL(path.join(project, 'js/data/cabin-secret.js')).href), { NIGHTS } = await import(pathToFileURL(path.join(project, 'js/services/cabin-story.js')).href);
  const { DESK_LETTERS } = await import(pathToFileURL(path.join(project, 'js/data/cabin-letters.js')).href);
  const secretBoards = BOARDS.filter(board => board.secret).map(board => board.id).sort();
  assert.ok(ROOM_SPOTS.some(spot => spot.id === 'secret' && spot.view.turn > 0) && secretBoards.join() === ['secret-desk', 'secret-hats', 'secret-log', 'secret-page', 'secret-rack', 'secret-record', 'secret-tags'].join(), 'The little room is a place to look round, with five things on its walls and floor (and on its table the register\'s top page and the old record book, sheets of their own)');
  assert.ok(SUBSTITUTES.every(([char]) => NAMES[char]) && DESK_LETTERS.every(letter => NAMES[letter.back.sign[0]]), 'Every initial on the desk has a name tag behind the bookcase');
  assert.deepEqual(NIGHTS.find(([date]) => date === '12/24'), ['12/24', 'K', 'H'], 'The night of 12/24 matches the note in the barn: blue K. starts, green H. finishes');
  assert.ok(NOTES.known.includes('原來，聖誕老人不只一位') && !Object.values(NOTES).join('').includes('從來不只是一個人') && !RULES.lines.join('').includes('實現了'), 'The first discovery is told; the deeper one is kept for later');
  const secret = await fs.readFile(path.join(project, 'js/components/cabin-secret.js'), 'utf8'), play = await fs.readFile(path.join(project, 'js/components/cabin-play.js'), 'utf8'), scene = await fs.readFile(path.join(project, 'js/components/cabin-scene.js'), 'utf8');
  assert.ok(secret.includes('knowsSantas(story.seen)') && secret.includes('cancelAnimationFrame(frame)') && !secret.includes('innerHTML'), 'The secret is known by the rules once the shift log is put right; the buttons follow the view and let go');
  assert.ok(play.includes('if (story.opened && knowsSantas(story.seen) && !story.told)') && play.includes('await cabin.santaReturn()') && play.includes('let opener = RETURN.chair;') && play.includes('opener = RETURN.door;') && scene.includes('restyled.delete(board.id)'), 'Santa comes home once the secret is known (or speaks from his chair, already in); a look set before a board arrives is applied when it does');
  const wardrobe = await fs.readFile(path.join(project, 'js/components/cabin-wardrobe.js'), 'utf8'), feed = await fs.readFile(path.join(project, 'js/components/cabin-feed.js'), 'utf8'), world = await fs.readFile(path.join(project, 'js/components/cabin-world.js'), 'utf8');
  assert.ok(wardrobe.includes('今天怎麼又多了一位聖誕老人') && feed.includes('今天的聖誕老人記得帶地衣來了') && feed.includes('上次那位總是記錯牠喜歡什麼') && world.includes('謝謝昨晚幫忙修好摩天輪的人'), 'Small clues outside, in words only');
});
await test('Santa 屋內修正：每個家具都點得到、小房間的紙不貼牆、彩燈跟著樹動、書桌逐步提示', async () => {
  const { ROOM_SPOTS, ROOM_PROPS, INSIDE, BOARDS, SECRET } = await import(pathToFileURL(path.join(project, 'js/components/cabin-art.js')).href);
  // From the middle of the room, a line to each place's centre must meet that place's own tap target first.
  const boxes = [...ROOM_SPOTS.map(spot => [spot.id, spot.box]), ...ROOM_PROPS.filter(prop => prop.box).map(prop => [prop.id, prop.box])];
  const enter = (o, d, [[cx, cy, cz], [w, h, z]]) => { let t0 = 0, t1 = Infinity; for (const [oi, di, c, s] of [[o[0], d[0], cx, w], [o[1], d[1], cy, h], [o[2], d[2], cz, z]]) { const lo = c - s / 2, hi = c + s / 2; if (Math.abs(di) < 1e-9) { if (oi < lo || oi > hi) return null; continue; } let a = (lo - oi) / di, b = (hi - oi) / di; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return null; } return t0; };
  for (const spot of ROOM_SPOTS.filter(spot => !['secret', 'shelf'].includes(spot.id))) {
    const direction = spot.box[0].map((value, i) => value - INSIDE.eye[i]);
    const first = boxes.map(([id, box]) => [id, enter(INSIDE.eye, direction, box)]).filter(([, t]) => t !== null).sort((a, b) => a[1] - b[1])[0]?.[0];
    assert.equal(first, spot.id, `From the middle of the room, tapping the ${spot.id} reaches it`);
  }
  // A sheet's paper edge lies 1.2 cm behind it: sheets on the little room's walls stand further off than that from the
  // walls' inner face (the walls stand inside the doorway, `SECRET.wall` thick, so they do not line up with the back wall).
  const shell = await fs.readFile(path.join(project, 'js/components/cabin-scene.js'), 'utf8');
  assert.ok(SECRET.wall > 0 && shell.includes('new THREE.Vector3(mid, height - wall / 2, BACK_WALL - depth / 2)') && shell.includes('for (const x of [left + wall / 2, left + width - wall / 2])'), 'The little room\'s ceiling and walls stand inside the doorway, not in line with the back wall');
  for (const board of BOARDS.filter(board => board.secret && board.turn)) {
    const gap = board.turn > 0 ? board.at[0] - SECRET.left - SECRET.wall : SECRET.left + SECRET.width - SECRET.wall - board.at[0];
    assert.ok(gap >= .025, `${board.id} stands clear of its wall, so its edge does not flicker against it`);
  }
  const scene = await fs.readFile(path.join(project, 'js/components/cabin-scene.js'), 'utf8'), desk = await fs.readFile(path.join(project, 'js/components/cabin-desk.js'), 'utf8');
  assert.ok(scene.includes("const COMPANIONS = { tree: ['tree-lights'] }") && scene.includes('together(id, sheet => { sheet.holder.rotation.z'), 'The tree lights sway and lift with the tree');
  assert.ok(desk.includes("element('p', 'desk-guide', work)") && desk.includes("tools.stamp.classList.toggle('is-ready'") && desk.includes("tools.seal.classList.toggle('is-ready'"), 'The desk says what can be done next and lights up the tool that can be used');
});
await test('Santa 書櫃解開後可以手動開關：點書櫃走過去近看、在近看時關上或推開、離開小房間時可順手關上', async () => {
  const scene = await fs.readFile(path.join(project, 'js/components/cabin-scene.js'), 'utf8'), play = await fs.readFile(path.join(project, 'js/components/cabin-play.js'), 'utf8'), books = await fs.readFile(path.join(project, 'js/components/cabin-books.js'), 'utf8'), secret = await fs.readFile(path.join(project, 'js/components/cabin-secret.js'), 'utf8');
  assert.ok(scene.includes("caseTarget.userData = { bookcase: true }; rigs.get('bookcase').add(caseTarget)") && scene.includes("else if (hit?.bookcase) setView('shelf')") && scene.includes("data.spot === 'secret' ? open : data.spot !== 'shelf'"), 'The bookcase can be tapped wherever it stands, open or shut, and that steps up to it');
  assert.ok(scene.includes("story.mend = setTimeout(") && scene.includes('story.open < .01'), 'Shutting, the wall behind is mended only once the case covers the doorway');
  assert.ok(scene.includes('raycaster.intersectObject(santaModel, true)'), 'Only a tap on Santa himself counts as one: the bookcase behind him can be tapped');
  assert.ok(play.includes('story.shut = !open; save(); cabin.openBookcase(open)') && play.includes('cabin.openBookcase(!progress.story.shut, false)'), 'Open or shut is kept, and comes back so');
  assert.ok(books.includes("'推開書櫃 →'") && secret.includes("'離開，關上書櫃 ↺'") && secret.includes('setTimeout(onShut, 1300)'), 'From the keyboard too: push it open from the shelf; leave the little room and shut it once clear of its swing');
});
await test('Santa 書櫃可以再玩一次：開著時近看可進小房間或關上，關上後書能重排、重新拼出 MORE 會再轉開一次', async () => {
  const play = await fs.readFile(path.join(project, 'js/components/cabin-play.js'), 'utf8'), books = await fs.readFile(path.join(project, 'js/components/cabin-books.js'), 'utf8'), page = await fs.readFile(path.join(project, 'js/santa.js'), 'utf8');
  assert.ok(books.includes('if (story.opened && !story.shut)') && books.includes("'走進小房間 →'") && books.includes("'關上書櫃 ↺'") && books.includes('toggle(false); later(2800, restart)'), 'Standing open, up close: go in, or shut it and the shelf is played again');
  assert.ok(books.includes('const replay = story.opened') && books.includes('const home = cabin.santaHome && !replay'), 'Shut again, the books come down whether Santa is home or not');
  assert.ok(books.includes("push.hidden = !replay || done || !solved(shelf)") && books.includes('toggle(true); later(2800, restart)'), 'It can simply be pushed open only while the books still spell MORE');
  assert.ok(books.includes('story.opened = true; story.shut = false; save(); onOpen()'), 'Spelling MORE again opens it again, with the same flash and creak');
  assert.ok(play.includes("restart: () => start('shelf')") && play.includes('enter: start') && !play.includes('swing: () => swing()'), 'The shelf game restarts in place; the bookcase is no longer worked from afar');
  assert.ok(page.includes("onTouch: (id, note) => { if (id === 'wheel' && play?.wheelOpen) play.enter('wheel'); else if (id === 'world-sign') play?.signpost(note); else if (id === 'santa') play?.chat(); else if (id === 'sleigh' && play?.canLoad) play.loadSleigh(); else if (note) play?.note(note, id); }") && page.includes('cabin?.setView(button.dataset.spot); back.focus()'), 'The page sends 看看書櫃 to the bookcase itself, open or shut');
});
await test('Santa 拖曳不會卡住：放開被攔下時（例如瀏覽器擴充功能）仍會結束拖曳，書一次只拿一本、Esc 只放回書', async () => {
  const dir = path.join(project, 'js/components'), files = (await fs.readdir(dir)).filter(name => name.startsWith('cabin-') && name.endsWith('.js'));
  for (const name of files) {
    const source = await fs.readFile(path.join(dir, name), 'utf8');
    if (source.includes('setPointerCapture')) assert.ok(source.includes('lostpointercapture'), `${name}: a drag that captures the pointer also ends when the capture is lost`);
  }
  const books = await fs.readFile(path.join(dir, 'cabin-books.js'), 'utf8'), scene = await fs.readFile(path.join(dir, 'cabin-scene.js'), 'utf8');
  assert.ok(books.includes("window.addEventListener(type, handler, { capture: true, signal: events.signal })") && books.includes('cabin.dropBook(id)') && books.includes("if (drag) letGo({ type: 'pointercancel', pointerId: drag.pointer })"), 'A book drag is followed on the window, remembers its book, and a book still in hand goes back first');
  assert.ok(scene.includes('if (other !== mesh && other.userData.held)') && scene.includes('mesh.userData.held = false; mesh.rotation.z = 0; } });'), 'Only one book is ever held; laying out the shelf leaves none in hand');
  assert.ok(books.includes("document.addEventListener('keydown', event => { if (event.key === 'Escape' && picked >= 0)") && books.includes('capture: true, signal: events.signal });'), 'Esc puts a picked book back before the page takes it as stepping out');
});
await test('Santa 空搖椅有座面：聖誕老人出門時才出現，紙條立在座面上', async () => {
  const art = await fs.readFile(path.join(project, 'js/components/cabin-art.js'), 'utf8'), scene = await fs.readFile(path.join(project, 'js/components/cabin-scene.js'), 'utf8');
  assert.ok(art.includes("{ id: 'chair-seat', w: .74, h: .5, at: [0, .335, -.04], flat: 'seat', draw: chairSeat, chair: true }") && art.includes("at: [0, .34, -.24], draw: chairNote"), 'A level seat between the chair back and front legs, the note standing on it');
  assert.ok(scene.includes("if (board.flat === 'seat') holder.rotation.x = -Math.PI / 2;") && scene.includes("for (const id of ['chair-note', 'chair-seat'])") && scene.includes('holder.visible = story.away'), 'Laid level, and shown only while Santa is out (his thighs dip below its front edge)');
});
await test('Santa 替身工作：登記簿簽縮寫加入，四件工作各在第一次完成時蓋章，摩天輪壞了要修', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [secret, play, feed, pulley, desk, wheel, scene, art, page] = await Promise.all(['js/components/cabin-secret.js', 'js/components/cabin-play.js', 'js/components/cabin-feed.js', 'js/components/cabin-pulley.js', 'js/components/cabin-desk.js', 'js/components/cabin-wheel.js', 'js/components/cabin-scene.js', 'js/components/cabin-art.js', 'js/santa.js'].map(read));
  const { JOBS, REGISTER } = await import(pathToFileURL(path.join(project, 'js/data/cabin-secret.js')).href), { VOLUNTEER_LETTERS } = await import(pathToFileURL(path.join(project, 'js/data/cabin-letters.js')).href), { TASKS } = await import(pathToFileURL(path.join(project, 'js/services/cabin-story.js')).href);
  assert.deepEqual(Object.keys(JOBS), TASKS); assert.equal(VOLUNTEER_LETTERS.length, 2); assert.ok(VOLUNTEER_LETTERS.every(entry => !entry.back.sign && entry.back.hand === 'you'), 'The new letters are signed with the visitor\'s own initial');
  assert.ok(REGISTER.rows.some(([mark, count]) => mark === 'H' && count === REGISTER.full), 'Holly\'s row is already full, and she is still on the shift log');
  assert.ok(secret.includes("if (!story.told) { element('li', 'register-blank', list, REGISTER.blank); return; }") && secret.includes('if (!canSign(char)) { tile.disabled = true;') && secret.includes("if (!leave.dataset.sure)"), 'The register is signed once Santa has told you the secret; taken initials cannot be chosen; leaving takes a second press');
  assert.ok(REGISTER.season === '2026 年聖誕季' && REGISTER.rows.every(([, , year]) => year >= 2003 && year <= 2023), 'The register\'s page: the season at the top, the year each one joined');
  assert.ok(play.includes("if (!record(progress.volunteer, id)) return;") && play.includes("onTask: () => task('lichen')") && play.includes("onLoaded: () => task('hay')") && play.includes("onTask: () => task('letters')") && play.includes("onMended: () => { progress.wheelRounds += 1; save(); task('wheel'); cabin.wheelBroken(false); }"), 'Each of the four jobs reports to one place, where the rule decides');
  assert.ok(feed.includes("let job = wants(), served = [];") && feed.includes('if (!feedsNext(served, kind))') && !pulley.includes('onTask') && desk.includes('if (VOLUNTEER_LETTERS.some(each => desk.sent.includes(`reply-${each.id}`))) onTask();'), 'Fed by the feeding table\'s clock even when he is full; the winch is no job any more; one new letter answered and sent');
  assert.ok(scene.includes('fair.speed += ((fair.broken ? 0 : 1) - fair.speed)') && scene.includes('wheelBroken(broken, animate = true)') && page.includes("if (id === 'wheel' && play?.wheelOpen) play.enter('wheel');"), 'Signed up, the big wheel slows to a stop, and a tap on it opens it to be mended');
  assert.ok(wheel.includes("import { BOARDS, PIECES, WHEEL, drive, link, radius } from '../services/cabin-gears.js';") && wheel.includes('drive(teethOnPegs(), setup)') && wheel.includes("on(piece.node, 'lostpointercapture', drop)") && wheel.includes("['ArrowRight', 'ArrowDown', 'Enter', ' ']") && wheel.includes('if (run.stop === \'jam\')'), 'The wheel is mended in its gearbox, by pointer or keyboard, with the rules in cabin-gears.js');
  assert.ok(art.includes('open: { target: [SECRET.left + SECRET.width * .62, .7, BOOKCASE.z + .15], yaw: .55 }') && scene.includes("if (view === 'shelf') aim('shelf');"), 'Standing open, the bookcase is looked at from the side, into the doorway');
  assert.ok(scene.includes('settings = settingsOf(name);') && scene.includes('const home = () => { const settings = settingsOf(view);'), 'The aim and the turning limit read the same settings, so a resize or a drag does not swing the view back and forth');
  assert.ok(wheel.includes("place(wheel, WHEEL.at, 90); paperLayer(wheel, '0 0 180 180', '', spokes, PAPER)"), 'The wheel\'s spokes are drawn whole round its hub, so no gap turns into view');
  const paper = await read('js/components/cabin-paper.js');
  assert.ok(/\.gearbox-actions button, \.desk-actions button, \.register-sign[^']*', 'tag'\]/.test(paper) && wheel.includes("paperLayer(banner, '0 0 300 72', '', ribbon, PAPER)") && wheel.includes('function door(parent)') && play.includes("paperLayer(stamp, '0 0 120 144', '', postage, STAMP)"), 'The gearbox has a ribbon banner, a paper door and plain paper buttons; a job done lands as a postage stamp');
});
await test('Santa 回信桌：收到的信換紙讀、翻面；回信摺進航空信封、封口、蓋郵戳、投進郵袋；替身挑一句回覆', async () => {
  const desk = await fs.readFile(path.join(project, 'js/components/cabin-desk.js'), 'utf8'), paper = await fs.readFile(path.join(project, 'js/components/cabin-paper.js'), 'utf8');
  const { DESK_LETTERS, VOLUNTEER_LETTERS } = await import(pathToFileURL(path.join(project, 'js/data/cabin-letters.js')).href);
  assert.ok([...DESK_LETTERS, ...VOLUNTEER_LETTERS].every(entry => ['kid', 'pad'].includes(entry.paper)) && VOLUNTEER_LETTERS.every(entry => entry.name && entry.answers.length === 3), 'Each letter has its own paper; each new letter has three things a volunteer may answer');
  assert.ok(desk.includes("if (kind === 'stamp' && sealed && !desk.marked.includes(id)) return postage;") && desk.includes("if (!current || current.kind !== 'out' || current.step !== 'envelope') return null;"), 'Only a reply in its envelope takes the seal, then the postmark: letters that came in are never stamped');
  assert.ok(desk.includes('desk.answers[answered.id] = current.choice;') && desk.includes('desk.sealed = desk.sealed.filter(id => id !== reply.id); desk.marked = desk.marked.filter(id => id !== reply.id); save();') && desk.includes("buttons.fold.disabled = step === 'compose' && current.choice === undefined;"), 'A volunteer\'s answer counts once the reply is folded in');
  assert.ok(paper.includes("['.desk-letter[data-paper=\"kid\"] .letter-face', 'lined']") && paper.includes("['.desk-envelope[data-kind=\"out\"]', 'airmail']") && paper.includes("['.envelope-wax', 'wax']") && paper.includes("attributeFilter: ['aria-pressed', 'data-paper', 'data-kind', 'data-thing']"), 'The desk\'s papers, envelopes, stamps and wax are drawn as paper, and drawn again when the letter or envelope changes');
});
await test('Santa 紙片不再一律信紙加虛線：按鈕是素紙、字幕貼膠帶、信角冬青，小房間的東西各畫成自己的樣子', async () => {
  const css = await fs.readFile(path.join(project, 'css/santa.css'), 'utf8'), paper = await fs.readFile(path.join(project, 'js/components/cabin-paper.js'), 'utf8'), secret = await fs.readFile(path.join(project, 'js/components/cabin-secret.js'), 'utf8');
  assert.ok(!css.includes('dashed') && !paper.includes('stroke-dasharray'), 'No dashed lines round the boxes and buttons');
  assert.ok(paper.includes("tag: ['#b5443c', '#7f312c'],") && paper.includes("pinned: ['#fbf3df', '#dccaa9', 'tape']") && paper.includes("letter: ['#fffdf6', '#e4d6bf', 'holly']"), 'Buttons are plain paper (nothing to tire the eye), captions taped up, Santa\'s letter has holly');
  assert.ok(["['.secret-card[data-thing=\"tags\"] .secret-tags li', 'label']", "['.secret-card[data-thing=\"tags\"], .gearbox', 'board']", "['.secret-card[data-thing=\"log\"]', 'clipboard']", "['.secret-card[data-thing=\"register\"]', 'ledger']", "['.secret-card[data-thing=\"rules\"]', 'booklet']"].every(kind => paper.includes(kind)) && css.includes('.cabin[data-paper] :is(.secret-card,'), 'The name board and its tags, the clipboard, the ledger and the booklet are drawn as paper, not flat boxes');
  assert.ok(secret.includes("card.dataset.thing = id === 'rack' && !signedUp(volunteer) ? 'note' : id === 'record' ? 'oldpage'") && ['register', 'tags', 'log', 'rules', 'note'].every(thing => css.includes(`.secret-card[data-thing="${thing}"]`)), 'The ledger, the name board, the clipboard, the booklet, the old record and index cards each look like themselves');
});
await test('Santa 替身工作都能重玩：只有第一次蓋章（摩天輪的動力箱、書桌的回信）', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [play, desk, wheel] = await Promise.all(['js/components/cabin-play.js', 'js/components/cabin-desk.js', 'js/components/cabin-wheel.js'].map(read));
  assert.ok(play.includes("get wheelOpen() { return pending(progress.volunteer, 'wheel') || progress.volunteer.tasks.includes('wheel'); }") && play.includes("again: !pending(progress.volunteer, 'wheel')") && wheel.includes('again = false'), 'Once mended, the wheel\'s gearbox opens again to be played');
  assert.ok(desk.includes("signedUp(volunteer) && !pending(volunteer, 'letters') ? VOLUNTEER_LETTERS.filter(entry => !answered(entry))") && desk.includes('if (entry.letter) { delete desk.answers[entry.letter];'), 'Once the letters are answered, they come round in the bundle and can be answered again, with a fresh envelope');
  assert.ok(play.includes('if (!record(progress.volunteer, id)) return;'), 'Only the first time counts: record() stamps a job once');
});
await test('Santa 卡片的字只在內頁裡捲，不會跑到封面或木框上；帳本內頁沒有不跟著捲的線', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [secret, wheel, paper, css] = await Promise.all(['js/components/cabin-secret.js', 'js/components/cabin-wheel.js', 'js/components/cabin-paper.js', 'css/santa.css'].map(read));
  assert.ok(secret.includes("const page = element('div', 'secret-body', card);") && wheel.includes("const inside = element('div', 'gearbox-body', box);"), 'The words go in a page of their own inside the card and the case');
  assert.ok(css.includes('.cabin .secret-card { display: flex; flex-direction: column; overflow: hidden; }') && css.includes('.secret-body { min-height: 0; overflow: auto;') && css.includes('.gearbox-body { min-height: 0; overflow: auto;'), 'The card and the case stand still; only their page scrolls');
  const ledger = paper.slice(paper.indexOf('ledger(paper, width, height, seed)'), paper.indexOf('booklet(paper'));
  assert.ok(!ledger.includes('#e8a3a0') && !ledger.includes('#e5d8bc') && ledger.includes('long = 26'), 'The ledger page has no margin line or rules standing still under scrolling words; its ribbon stays on the cover');
});
await test('Santa 故事結尾：紅繩舊紀錄簿（第二次反轉）、三個章許願、四件工作留下、結局 A／B／C 與真相版', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [play, secret, finaleUi, paint, paper] = await Promise.all(['js/components/cabin-play.js', 'js/components/cabin-secret.js', 'js/components/cabin-finale.js', 'js/components/cabin-paint.js', 'js/components/cabin-paper.js'].map(read));
  const { WISHES, ENDINGS, RECORD } = await import(pathToFileURL(path.join(project, 'js/data/cabin-finale.js')).href);
  assert.deepEqual(WISHES.map(wish => wish.id), ['sleigh', 'snow', 'gift', 'blessing']); assert.deepEqual(Object.keys(ENDINGS), ['A', 'B', 'C']);
  assert.ok(RECORD.entry[0].startsWith('2003') && RECORD.entry.includes('H.') && RECORD.since.some(line => line.includes('見習')), 'Holly\'s old record matches the snow globe (H. · 2003), a trainee her first years');
  assert.ok(secret.includes("if (!finale.unlocked) { lock(page); return; }") && !secret.includes('canWish(') && !secret.includes('canStay(') && secret.includes("if (knowsSantas(story.seen)) { if (!finale.twist) onTwist(); }") && secret.includes('else later(600, () => say(RECORD.surface));'), 'The old record opens to its code, understood only with the secret known; neither the register nor the log offers an ending (only Santa asks, docs/SANTA-POLISH-1212.md 7-1)');
  const outside = play.slice(play.indexOf('    outside() {'), play.indexOf('    get opened()'));
  assert.ok(play.includes("const tell = kind => { reach(kind); if (kind !== 'A' && trueMiracle(finale) && !finale.truth)") && !play.includes("ending('D')") && play.includes("if (canGoHome(progress) && told) questions.push(one('home', ASKS.home,") && !play.includes('SIGNPOST.home') && !outside.includes('ending(') && play.includes("cabin.repaint('secret-tags', { mine: true }); cabin.repaint('secret-hats', { mine: true });"), 'B or C told true once the old record is understood, nothing told after it; A only when Santa is told you want to go home (the signpost points to him), never on walking out; the visitor\'s tag and hat hang on the sixth hooks');
  assert.ok(finaleUi.includes('export function wishScene') && !finaleUi.includes('endingCard') && !finaleUi.includes('innerHTML'), 'Wish scenes, text only through textContent; the endings are told in their theatre');
  assert.ok(paint.includes("'secret-tags': [{ mine: true }], 'secret-hats': [{ mine: true }]") && /\.theatre-close[^']*', 'tag'\]/.test(paper) && paper.includes("['.secret-card[data-thing=\"oldpage\"]', 'oldpage']"), 'The board with the visitor\'s tag is drawn ahead; the theatre\'s buttons and the old page are drawn as paper');
});
await test('Santa 第五章最終選擇：世界路標回家、許願與早班都要確認、聖誕老人只問一次、帽架第六鉤、紀念明信片', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [play, secret, santa, card, css, art, stamps] = await Promise.all(['js/components/cabin-play.js', 'js/components/cabin-secret.js', 'js/santa.js', 'js/components/cabin-postcard.js', 'css/santa.css', 'js/components/cabin-art.js', 'js/components/cabin-ending-stamps.js'].map(read));
  const { WISH, STAY, SIGNPOST, CHOICE, ASKS, POSTCARD, TRUTH } = await import(pathToFileURL(path.join(project, 'js/data/cabin-finale.js')).href);
  for (const [name, words] of Object.entries({ WISH, STAY, SIGNPOST })) assert.ok(words.sure && words.yes && words.no, `${name}: asked once more, yes or not yet`);
  assert.ok(CHOICE.wish && CHOICE.stay && CHOICE.later && CHOICE.learn && ASKS.choose && ASKS.home && ASKS.other && !('wish' in ASKS), 'The last choice: a wish, staying on, or looking round longer (or Holly first); asked of Santa too, with going home and "what if"'); assert.ok(TRUTH.star && POSTCARD.truth[0] === 'Dear Christmas Traveler,' && ['A', 'B', 'C'].every(kind => POSTCARD.lines[kind]?.length && POSTCARD.sign[kind]));
  assert.ok(santa.includes("else if (id === 'world-sign') play?.signpost(note);") && play.includes('    signpost,'), 'The world signpost in the yard is the way home');
  assert.ok(play.includes("onPick: () => { home.node.remove(); card = null; ending('A'); }") && play.includes("decided(finale) ? note : SIGNPOST.ask"), 'Going home (asked of Santa) is confirmed; the signpost only says to ask him');
  assert.ok(play.includes('if (canStay(progress.volunteer, finale) && !finale.asked && cabin.santaHome) { later(900, () => choose(true)); return; }') && play.includes("...(finale.twist ? [] : [{ text: CHOICE.learn, tone: 'holly',") && play.includes("questions.push(one('other', ASKS.other,") && play.includes('if (auto) { if (finale.asked) return; finale.asked = true; save(); }') && play.includes("storyCard(layer, { title: TITLES.choice, label: CHOICE.title, className: 'choice-card',") && play.includes('sure(STAY.sure, STAY.yes, STAY.no, stay)') && play.includes('sure(WISH.sure(wish.name), WISH.yes, WISH.no, () => grant(wish.id))'), 'All four jobs done, Santa asks once by himself, on a card: the wish or staying on, each confirmed once, told there and then; not knowing Holly yet, you may go and read first; after it, the other is told as "what if"');
  assert.ok(!secret.includes('confirm(sign, STAY, ') && !secret.includes('confirm(make,') && secret.includes('endingStamps(card, finale, watch);') && stamps.includes("for (const kind of [...ENDING_KINDS, 'truth'])") && stamps.includes("reached ? TRUTH.star : '？'") && css.includes('.register-sign[hidden] { display: none; }'), 'The register no longer offers the wish or the shift (Santa asks them); it stamps A, B, C and a star for the truth, a grey question mark until it is found');
  assert.ok(art.includes("SUBSTITUTES[i]?.[0] ?? (state.mine ? 'mine' : null)") && secret.includes('finale.stayed ? NOTES.hatsMine : NOTES.hats'), 'Staying on, your hat hangs on the sixth peg');
  assert.ok(card.includes("import { holly, rasterize, shape, paperFilter } from './paper-art.js';") && card.includes("canvas.toDataURL('image/png')") && card.includes('link.download = POSTCARD.file(kind)') && card.includes("home.href = '/'") && !card.includes('innerHTML'), 'The postcard is cut from paper, saved as the very PNG shown, and leads back Home');
  assert.ok(play.includes('if (!replay) card = postcard({') && play.includes("theatre = null; card = null; cleanup();"), 'A postcard after each ending reached (not after a replay); leaving clears it');
});
await test('Santa 第七階段：觸控點擊範圍至少 44px、手指放開的容許範圍、舊紀錄簿先開過的提示、遮擋檢查與存檔恢復驗收', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [css, bag, story, clues, audit, playthrough] = await Promise.all(['css/santa.css', 'js/components/cabin-bag.js', 'js/services/cabin-story.js', 'js/data/cabin-clues.js', 'scripts/santa-audit.mjs', 'scripts/check-santa-playthrough.mjs'].map(read));
  const coarse = css.slice(css.lastIndexOf('@media (pointer: coarse) {'));
  assert.ok(coarse.includes(":is(.play-target, .hearth-log, .desk-drawer, .musicbox-drawer)::after { content: ''; position: absolute; inset: min(0px, calc((100% - 44px) / 2)); }") && coarse.includes('.theatre-skip') && coarse.includes('.register-endings > :is(span, button):not(:first-child) { width: 2.75rem; }'), 'Small things in the scene reach 44px by an invisible area; the card buttons, 跳過 and the ending stamps are 44px');
  assert.ok(css.includes('.notebook-button { top: .6rem; right: .6rem; width: 44px; height: 52px; }') && !css.includes('.secret-thing[data-id="record"] { z-index') && css.includes('.drawer-card { z-index: 6; }'), 'The clue book is big enough on a phone; the old record and the drawer card are not covered');
  assert.ok(bag.includes("pad: event.pointerType === 'mouse' ? 8 : 16") && bag.includes('return best ?? near;'), 'A finger may land a little off a place, but never takes the one beside the place it is right over');
  assert.ok(story.includes("finale.unlocked ? 'reread' : 'cord'") && clues.includes("title: '再讀一次舊紀錄簿'") && clues.includes('分信：台北 E.'), 'Opened the old record early: the hint says to read it again; the last job hint gives the sorting too');
  assert.ok(audit.includes("const file = process.env.AUDIT;") && audit.includes('if (!file) return async () => {};') && playthrough.includes('const RELOAD = Boolean(process.env.RELOAD)') && playthrough.includes("await checkpoint('the room',"), 'The browser checks can look for covered and small controls (AUDIT), and the playthrough can reload at every chapter (RELOAD)');
});
await test('Santa 回饋修正：真的抽屜（書桌、音樂盒）、卡片蓋過小房間的熱區、信架、從頭再玩一次', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [art, paint, scene, desk, music, play, secret, notebook, progress, santa] = await Promise.all(['js/components/cabin-art.js', 'js/components/cabin-paint.js', 'js/components/cabin-scene.js', 'js/components/cabin-desk.js', 'js/components/cabin-musicbox.js', 'js/components/cabin-play.js', 'js/components/cabin-secret.js', 'js/components/cabin-notebook.js', 'js/services/cabin-progress.js', 'js/santa.js'].map(read));
  assert.ok(art.includes('export const DRAWERS = {') && art.includes("fill: '#2b1d16'") && art.includes("fill: '#2a1412'") && paint.includes("'desk-drawer-front': [{ key: true }], 'desk-drawer-inside': [{ taken: true }], 'musicbox-drawer-front': [{ undone: true }], 'musicbox-drawer-inside': [{ empty: true }]"), 'Each drawer is a box of paper pieces (cut ahead, with their looks) in a dark slot drawn on its furniture');
  assert.ok(scene.includes('async function buildDrawer(id)') && scene.includes('drawer.bottom.scale.y = share;') && !scene.includes('const back = plane(side') && scene.includes('drawerRect(id) {'), 'The drawers slide in the scene; while shut only the front is there');
  assert.ok(!desk.includes("paperLayer(drawer,") && !music.includes("paperLayer(drawer,") && desk.includes("cabin.drawer('desk', { open })") && music.includes("cabin.drawer('musicbox', { open })") && play.includes("cabin.drawer('desk', { front: gone('key') ? { key: true } : {}"), 'The buttons are only where the fronts are; the games and the save drive the drawers in the scene');
  const things = secret.slice(secret.indexOf('const THINGS = {'), secret.indexOf('};', secret.indexOf('const THINGS = {')));
  assert.ok(things.indexOf("rack: ['secret-rack'") < things.indexOf("record: ['secret-desk'"), 'The old record book comes after the rack, so it is over the rack and under any card');
  assert.ok(art.includes("const [ox, oy, ox2, oy2] = box('outbox'), ocx = (ox + ox2) / 2, foot = oy2 - 30, lean = `rotate(-3 ${ocx} ${foot})`;"), 'The reply stands in its letter rack, its foot hidden by the front board');
  assert.ok(progress.includes("export const FOUND = 'holy-merry:cabin:found';") && santa.includes("FOUND = 'holy-merry:cabin:found'") && progress.includes("export const TIP = 'holy-merry:cabin:tip';") && santa.includes("TIP = 'holy-merry:cabin:tip'") && notebook.includes("yes.addEventListener('click', () => { yes.disabled = true; resetProgress(); Promise.race([forget(), new Promise(done => setTimeout(done, 2500))]).catch(() => {}).finally(() => location.reload()); });") && notebook.includes('RESTART.ask'), 'Starting over is at the bottom of the clue book, asked once more, forgets only the village (and its copy with the account), and shows the welcome again');
});
await test('Santa 房間牆面佈置：每件裝飾與聖誕樹是自己的紙板（比牆細），會動的是獨立圖層，只在走進屋時才下載，流量有上限', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [art, decor, scene] = await Promise.all(['js/components/cabin-art.js', 'js/components/cabin-decor.js', 'js/components/cabin-scene.js'].map(read));
  const { DECOR } = await import(pathToFileURL(path.join(project, 'js/components/cabin-art.js')).href);
  assert.ok(DECOR.length >= 15 && DECOR.every(board => board.decor && board.room && board.detail >= 1.4 && board.id.startsWith('decor-')), 'Each decoration is a room sheet of its own, cut finer than the wall');
  assert.ok(!/morningWindow|pictureFrame\(|adventHouse\(paper, 710/.test(art) && art.includes('...DECOR,'), 'The walls no longer carry the windows, pictures, candles and jar drawn coarse on them');
  assert.ok(['decor-gable-back', 'decor-gable-front', 'decor-arched-door', 'decor-door', 'decor-coat'].every(id => DECOR.some(board => board.id === id)) && !/coatPegs\(paper|archedDoor\(paper|holly\(paper, x - 20/.test(art), 'The gables, the arched door, the door frame and the coat pegs are sheets of their own too');
  assert.ok(DECOR.filter(board => !board.id.endsWith('-view')).every(board => board.margin[0] > 0) && art.includes("side === 'left' ? 960 : width / 2 - 16"), 'Every decoration but a window view has a margin, so its paper rim is never cut; the left window sits between posts');
  assert.ok(!decor.includes('innerHTML') && !/Gradient|dasharray/.test(decor), 'Paper only: no gradients or dashes');
  assert.ok(['snowfall: true', 'twinkle: true', 'candle: true', 'sway: true', 'advent: ADVENT_WINDOWS'].every(flag => art.includes(flag)) && scene.includes('function snowPane(holder, board)') && scene.includes('function adventLights(holder, board)') && scene.includes("holder.rotation.z = still ? 0 : Math.sin(t * 4.1 + index) * .06;"), 'Snow past the windows, twinkling bulbs, flickering candles, swaying wreath, calendar and snowflakes, the advent windows lit for the day; still under reduced motion');
  assert.ok(scene.includes('if (indoorView(name)) furnish();') && scene.includes('board.decor ? decor :'), 'Decorations are fetched the first time the visitor heads indoors');
  assert.ok(art.includes('export function treeLights({ plain }, { width, height }) {') && decor.includes('({ plain: paper }, { width: w, height: h }) => {') && scene.includes('material.opacity = still ? 1 : .8 + Math.sin(t * 2.6 + index) * .2;'), 'Bulbs are glass, drawn without the paper rim (no blurred halo), and twinkle gently');
  assert.ok(/\{ id: 'tree', [^}]*detail: 2\.2, decor: true \}/.test(art) && /\{ id: 'tree-lights', [^}]*detail: 2\.2, decor: true \}/.test(art), 'The tree is cut finer, and fetched with the decorations');
  // What they cost to download, per picture set (a large screen, a phone).
  const { BOARDS } = await import(pathToFileURL(path.join(project, 'js/components/cabin-art.js')).href), lazy = BOARDS.filter(board => board.decor).map(board => board.id);
  // (the trimmed tree is only fetched once all five gifts are found, in place of the plain one: it is weighed on its own)
  const later = name => name.startsWith('tree--trimmed');
  const size = async set => { let bytes = 0; for (const name of await fs.readdir(path.join(project, 'images/cabin', set))) if (!later(name) && lazy.some(id => name === `${id}.webp` || name.startsWith(`${id}--`))) bytes += (await fs.stat(path.join(project, 'images/cabin', set, name))).size; return bytes / 1024; };
  const [large, small] = [await size('large'), await size('small')];
  assert.ok(large <= 540 && small <= 215, `Decorations and the tree stay light: ${large.toFixed(0)} KB on a large screen, ${small.toFixed(0)} KB on a phone`);
  const trimmedSize = async set => (await fs.stat(path.join(project, 'images/cabin', set, 'tree--trimmed-true.webp'))).size / 1024;
  assert.ok(await trimmedSize('large') <= 90 && await trimmedSize('small') <= 35, 'The trimmed tree, fetched only once it is trimmed, is no heavier than the plain one and a little more');
});
await test('Santa 引導：每個目標都有一句白話的「現在要做什麼」（只寫在線索本裡），目標一換線索本只冒紅點、不跳文字，聖誕老人開口邀請加入', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [notebook, play, secretData] = await Promise.all(['js/components/cabin-notebook.js', 'js/components/cabin-play.js', 'js/data/cabin-secret.js'].map(read));
  const { GOALS } = await import(pathToFileURL(path.join(project, 'js/data/cabin-clues.js')).href);
  assert.ok(Object.values(GOALS).every(each => each.task && each.task.length < 60), 'Every goal says what to do now, in one short line');
  assert.ok(GOALS.log.task.includes('聖誕老人就會回來') && GOALS.secret.task.includes('有話想跟你說') && GOALS.join.task.includes('登記簿') && GOALS.join.task.includes('我想回家'), 'When Santa comes back, and how to join (or go home: tell Santa), are said plainly');
  assert.ok(notebook.includes("element('p', 'notebook-task', help, GOALS[now].task);") && notebook.includes('goalNow = now; show(); dot.hidden = false;') && !/notebook-slip|setInterval|還在找嗎|新目標/.test(notebook) && play.includes('notebook?.check();'), 'What to do now is written in the clue book; when it moves on the book only hops, nothing pops up');
  assert.ok(secretData.includes('invite:') && play.includes('talk.scene(lines, { open: () => { then(); talk.hide(); later(500, helpCard); } });') && play.includes("first = 'register'; if (progress.story.shut) swing(true); cabin.setView('secret');") && play.includes("storyCard(layer, { title: TITLES.help, className: 'help-card',") && play.includes('const then = () => { invite(); story.told = true; save(); notebook.refresh(); };'), 'Having told the secret, Santa asks on a story card whether you will join (the register is brought to you) or go home');
});
await test('Santa 故事前後一致：守則與許願的章數相同、蓋章後不自動跳出下一步、蓋上去的是墨水、故事線文件', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const { RULES } = await import(pathToFileURL(path.join(project, 'js/data/cabin-secret.js')).href), finale = await import(pathToFileURL(path.join(project, 'js/data/cabin-finale.js')).href), { WISH } = finale, { WISH_COST } = await import(pathToFileURL(path.join(project, 'js/services/cabin-story.js')).href);
  const count = ['零', '一', '二', '三', '四'][WISH_COST];
  assert.ok(RULES.lines.some(line => line.includes(`集到${count}個章`)) && WISH.invite.includes(`集到${count}個章`), 'The rulebook and the wish say the same number of stamps as the rule');
  const [play, secret, desk, story] = await Promise.all(['js/components/cabin-play.js', 'js/components/cabin-secret.js', 'js/components/cabin-desk.js', 'docs/SANTA-STORY.md'].map(read));
  assert.ok(!('NEXT' in finale) && !play.includes('NEXT[') && play.includes('save(); notebook.tick(id); later(1500, () => {') && play.includes("inked(element('span', 'stamp-postmark', stamp), '0 0 120 80', postmark);"), 'After a stamp nothing pops up to say where to go: the stamp is postmarked, the clue book ticks the job and hops, and Santa says it when asked');
  assert.ok(play.includes("card('choose', ASKS.choose, ASKS.wishLine, () => choose());") && !play.includes('ask-card') && play.includes('calling = SANTA_ON_HOLLY; talk?.call(true);') && play.includes('calling = TALK.four; talk?.call(true);') && !play.includes('TALK.three'), 'The last choice can be asked for in his talk; he calls you over (his portrait hops) for Holly, and once all four jobs are done out in the yard (never at three)');
  assert.ok(secret.includes('inked(stamps,') && secret.includes('inked(fulfilled,') && desk.includes('inked(postmark,') && desk.includes('inked(arrived,'), 'Stamps and postmarks are ink drawn in SVG');
  assert.ok(['第一次', '第二次', '結局 A', '真相'].every(word => story.includes(word)) || ['兩次反轉', 'A　普通訪客', 'D　真正的聖誕奇蹟'].every(word => story.includes(word)), 'The story line is written down in one place');
});
await test('Santa 結局劇場：全螢幕紙雕立體書、逐字寫出、跳過與 Esc、重看、紙片雪', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [stage, art, css, play, secret, backdrop, glyphs, build] = await Promise.all(['js/components/cabin-ending.js', 'js/components/cabin-ending-art.js', 'css/santa.css', 'js/components/cabin-play.js', 'js/components/cabin-secret.js', 'js/components/cabin-backdrop.js', 'js/data/heading-glyphs.js', 'scripts/build-title-glyphs.mjs'].map(read));
  assert.ok(stage.includes("const SCENES = { A: goingHome, B: wishGranted, C: stayingOn };") && stage.includes('miracle(act, { mark });') && stage.includes('theatre.showModal()') && !stage.includes('innerHTML') && !art.includes('innerHTML'), 'Each ending has its own scene, over the whole page; words only through textContent');
  assert.ok(stage.includes("event.preventDefault(); event.stopPropagation(); escape();") && stage.includes("theatre.classList.add('is-skipped')") && stage.includes("matchMedia('(prefers-reduced-motion: reduce)')"), 'Esc and 跳過 put everything where it ends, without leaving the room behind; reduced motion stands finished');
  assert.ok(stage.includes("element('span', 'sr-only', line, text)") && stage.includes("element('span', 'theatre-char', ink, char)"), 'The words are written in a character at a time; screen readers get each line whole');
  for (const key of ['ending-a', 'ending-b', 'ending-c']) assert.ok(glyphs.includes(`"${key}"`) && build.includes(`'${key}'`), `${key}: the title is paper letters made by the glyph script`);
  assert.ok(play.includes('ending(kind, { replay: true })') && secret.includes("const watch = kind => { sound.play('pick'); onReplay(kind); };") && play.includes('theatre?.close(); theatre = null;'), 'Endings seen are replayed from the register; leaving closes the theatre');
  const theatre = css.slice(css.indexOf('/* 結局劇場'));
  assert.ok(theatre.includes('.ending-theatre.is-skipped') && theatre.includes('@media (prefers-reduced-motion: reduce) { .ending-theatre[open], .ending-theatre :is(*, *::before, *::after) { animation: none !important; }') && !/gradient|dashed|clip-path|border-radius: 50%/.test(theatre), 'The theatre moves only paper pieces: no CSS gradients, dashes or round CSS shapes');
  assert.ok(backdrop.includes('export function flakeDot()') && backdrop.includes('flake.append(dot.cloneNode(true))') && /\.cabin-flake \{ position: absolute; top: -12px; width: 9px; height: 9px; animation:/.test(css), 'The sky\'s snow is round dots cut from paper, not CSS circles');
  // The walk home and the sleigh's flight are set out once in the art and once in santa.css: they have to agree.
  const { WALK, FLIGHT } = await import(pathToFileURL(path.join(project, 'js/components/cabin-ending-art.js')).href);
  const frames = name => [...css.match(new RegExp(`@keyframes ${name} \\{([\\s\\S]*?)\\n\\}`))[1].matchAll(/(\d+)% \{ translate: (\S+) (\S+); scale: ([\d.]+);/g)].map(([, at, x, y, size]) => [Number(at) / 100, parseFloat(x), parseFloat(y), Number(size)]);
  const near = (a, b, tolerance) => Math.abs(a - b) <= tolerance;
  assert.equal(frames('a-walk').length, WALK.points.length); assert.equal(frames('b-fly').length, FLIGHT.points.length);
  frames('a-walk').forEach(([at, x, y, size], i) => { const [px, py, ps] = WALK.points[i], [x0, y0] = WALK.points[0]; assert.ok(near(at, WALK.at[i], .011) && near(x, (px - x0) / 6, .01) && near(y, (py - y0) / 6, .01) && near(size, ps, .001), `a-walk ${i}`); });
  frames('b-fly').forEach(([, x, y, size], i) => { const [px, py, ps] = FLIGHT.points[i], [x5, y5, s5] = FLIGHT.points[5]; assert.ok(near(x, (px - x5) / 6, .01) && near(y, (py - y5) / 6, .01) && near(size, ps / s5, .002), `b-fly ${i}`); });
});
await test('Santa 線索本：看到的線索自動記下、分段提示依故事進度、紙雕筆記本', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  // Every game in the yard and the room may write into the book: all of js/components/cabin-*.js but the book itself.
  const gameFiles = (await fs.readdir(path.join(project, 'js/components'))).filter(name => /^cabin-.*\.js$/.test(name) && !['cabin-notebook.js', 'cabin-play.js', 'cabin-paper.js'].includes(name)).map(name => `js/components/${name}`);
  const [book, play, paper, ...games] = await Promise.all(['js/components/cabin-notebook.js', 'js/components/cabin-play.js', 'js/components/cabin-paper.js', ...gameFiles].map(read));
  const { NOTEBOOK } = await import(pathToFileURL(path.join(project, 'js/data/cabin-clues.js')).href);
  assert.ok(book.includes('export function mountNotebook') && book.includes("paperLayer(button, '0 0 48 56', 'notebook-icon', cover, PAPER)") && !book.includes('innerHTML'), 'The clue book is a paper notebook; words only through textContent');
  assert.ok(book.includes('const now = goal(progress)') && book.includes('progress.hints[now] = shown + 1; hintJustAsked = now;'), 'Hints follow the story (cabin-story.js goal) and get plainer one at a time, kept between visits');
  assert.ok(book.includes("if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); }"), 'Esc closes the book without leaving the room');
  assert.ok(play.includes('notebook = mountNotebook(stage, { progress, save, sound, watch: kind => replay(kind), go: id => go(id), canGo: id => Boolean(route(id)), forget }); const clue = id => notebook.add(id);') && play.includes("if (id === 'wish-board') clue('wish-board');"), 'Games write into the book through one function');
  // Every clue the games write is one the book knows, and every clue in the book is written somewhere.
  const written = [...games.join('\n').matchAll(/clue\((?:'([\w-]+)'|current\.entry\.id === 'route' \? 'route-note' : 'letter-backs'|id)\)/g)];
  assert.ok(written.length >= 6, 'The games record their clues where they are seen');
  const named = new Set([...[...games, play].join('\n').matchAll(/clue\('([\w-]+)'\)/g)].map(([, id]) => id).concat(games.join('\n').includes("'route-note' : 'letter-backs'") ? ['route-note', 'letter-backs'] : [], games.join('\n').includes('if (id === \'tags\' || id === \'rules\') { clue(id);') ? ['tags', 'rules'] : [], play.includes('clue(`gift-${mark}`)') ? [...games.join('\n').matchAll(/gift\('([A-Z])'\)/g)].map(([, mark]) => `gift-${mark}`) : []));
  for (const id of Object.keys(NOTEBOOK)) assert.ok(named.has(id), `${id} is written into the book somewhere`);
  assert.ok(paper.includes("[`:is(.board-half:first-child, .cover-lining)[data-kind=\"${n}\"]`, `boardLeft${n}`]") && paper.includes("[`boardLeft${n}`, bookBoard('right', n)]") && paper.includes("pageLeft: bookPage('right')") && paper.includes("coverLeft: bookCover('left')") && paper.includes("['.book-band', 'band']"), 'Its boards, pages, cover, band and tabs are cut like every other sheet');
  // Opened, it is a book turned a leaf at a time as the Intro's storybook is, with a tab for now, each place and the gifts.
  const { CLUE_PLACES, GOAL_CLUES, GOALS } = await import(pathToFileURL(path.join(project, 'js/data/cabin-clues.js')).href);
  const placed = [...CLUE_PLACES.flatMap(([, , ids]) => ids), ...Object.keys(NOTEBOOK).filter(id => id.startsWith('gift-'))];
  assert.deepEqual([...placed].sort(), Object.keys(NOTEBOOK).sort(), 'Every clue has one place in the book (the gifts have theirs)');
  assert.ok(Object.values(NOTEBOOK).every(clue => clue.name && clue.place && clue.text) && new Set(Object.values(NOTEBOOK).map(clue => clue.name)).size === Object.keys(NOTEBOOK).length, 'Each clue has a name of its own for its sticker');
  assert.deepEqual(Object.keys(GOAL_CLUES).sort(), Object.keys(GOALS).sort()); assert.ok(Object.values(GOAL_CLUES).flat().every(id => NOTEBOOK[id]), 'Each goal names the clues it turns on, all of them real');
  assert.ok(book.includes("const axis = narrow() ? 'rotateX' : 'rotateY'") && book.includes("on(shell, 'touchmove'") && book.includes('if (calm() || !node.animate)') && book.includes("{ now: ['Now', '現在'], yard: ['Yard', '院子'], house: ['Cabin', '小屋'], room: ['Room', '小房間'], gifts: ['Gifts', '見面禮'] }"), 'An upright spine on a wide screen and one across the middle at 700px and narrower, a finger sliding to turn, at once with less motion; tabs for now, each place and the gifts');
});
await test('Santa 線索本像一本真的書：封面和書板一樣大、標籤跟著紙頁翻、兩頁內容量過再平均分', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [book, paper, css] = await Promise.all(['js/components/cabin-notebook.js', 'js/components/cabin-paper.js', 'css/santa.css'].map(read));
  const { share } = await import(pathToFileURL(path.join(project, 'js/components/cabin-notebook.js')).href);
  const ends = heights => heights.reduce((list, height) => [...list, (list.at(-1) ?? 0) + height], []);
  // A part is laid over an even number of pages, as few as hold it and as even as it goes; a block alone leaves the other
  // page empty, never a page over.
  assert.deepEqual(share(ends([100, 64, 64, 64]), 500), [[0, 2], [2, 4]]);
  assert.deepEqual(share(ends([110]), 500), [[0, 1], [1, 1]]);
  assert.deepEqual(share([], 300), [[0, 0], [0, 0]]);
  const house = share(ends([104, ...Array(11).fill(72)]), 413), tall = ([i, j], list) => (j > i ? list[j - 1] - (i ? list[i - 1] : 0) : 0), houseEnds = ends([104, ...Array(11).fill(72)]);
  assert.equal(house.length % 2, 0); assert.ok(house.length > 2 && house.every(page => tall(page, houseEnds) <= 413), 'What will not go on one spread goes on two rather than running over');
  // The jobs list goes on from the left page to the right one when that evens the spread (both lie open together), but
  // over a turn of the leaf only when it has to.
  const now = ends([100, 95, 70, 70, 70, 90, 69, 90]), joins = [false, false, true, true, true, false, false, false];
  assert.deepEqual(share(now, 445, joins), [[0, 4], [4, 8]]);
  const phone = share(now, 231, joins);
  assert.ok(phone.every(page => tall(page, now) <= 231), 'On a phone no page runs over');
  assert.ok(share(ends([110, 100, 72, 72, 72, 98, 69, 69, 69, 69, 75]), 445, [false, false, true, true, true, false, false, false, false, false, false]).slice(0, 2).every(page => tall(page, ends([110, 100, 72, 72, 72, 98, 69, 69, 69, 69, 75])) > 150), 'Over two spreads, the first is not the goal alone beside the jobs');
  assert.ok(book.includes('share(ends, room, blocks.map(draw => Boolean(draw.join)))') && book.includes('return node.offsetTop + node.offsetHeight - top;'), 'The blocks are measured on a hidden page as wide as a real one');
  // Shut, the cover covers the board under it exactly; open, its inside is the left (upper) board with the first page on it.
  assert.ok(css.includes('.book-cover { z-index: 4; top: calc(var(--edge-top) * -1); bottom: calc(var(--edge-bottom) * -1); left: 50%; right: calc(var(--edge-side) * -1);') && css.includes('.book-board { position: absolute; inset: calc(var(--edge-top) * -1) calc(var(--edge-side) * -1) calc(var(--edge-bottom) * -1);'), 'The cover is the size of the board it shuts over');
  assert.ok(css.includes('.cover-lining > :is(.leaf-tabs, .cover-page) { position: absolute; top: var(--edge-top); bottom: var(--edge-bottom); left: var(--edge-side); right: 0;') && book.includes("const lining = element('div', 'leaf-face leaf-back cover-lining', lid)") && book.includes('fill(b.sheet, b.pages[2 * b.spread]);'), 'The inside of the cover is a board with the first left page on it, so nothing pops in when it lands');
  assert.ok(css.includes('.notebook-card:is([data-state="shut"], [data-state="opening"], [data-state="closing"]) :is(.book-page[data-slot="a"], .board-half:first-child) { visibility: hidden; }') && book.includes('shell.style.transform = shift(-25)') && book.includes('slide(shell, shift(-25), shift(0), 640)'), 'Shut, the book lies in the middle and slides over as it opens');
  // The band slips off before the cover opens and back on once it is shut; the cover no longer has one painted on.
  assert.ok(book.includes('await slip(band, true)') && book.includes('await slip(b.band, false)') && !/bookCover[\s\S]{0,800}width - 30/.test(paper), 'The elastic band slips off and on, and does not swing with the cover');
  // The tabs are stuck to the leaves where each part begins: on the side their leaf lies, riding over with it.
  assert.ok(book.includes("tab.dataset.side = !b.shut && firstOf(tab.dataset.section) <= b.spread ? turned : ahead;") && book.includes("carry(b.leaf, Object.keys(SECTIONS).filter(id => firstOf(id) > Math.min(from, target) && firstOf(id) <= Math.max(from, target)));") && book.includes("carry(lid, ['now'])"), 'The tabs lie where their leaves do and turn over with them');
  assert.ok(css.includes('.leaf-tabs { position: absolute; inset: 0; transform: translateZ(-1px); backface-visibility: hidden; }') && css.includes('.book-tab[data-side="left"] { right: calc(100% - var(--tab-under));'), 'A tab is tucked under its paper and sticks out of the fore-edge');
  // Outside, the book is in English; the corner icon is gone while the book is out of it.
  assert.ok(book.includes("element('p', 'cover-title', face, 'Clue Book').lang = 'en';") && css.includes('.notebook-button[aria-expanded="true"] { visibility: hidden; }'), 'Its cover reads Clue Book, and the corner is empty while it is open');
});
await test('Santa 線索貼紙有那樣東西的紙雕小圖，剛找到的會貼上去', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [book, art, css] = await Promise.all(['js/components/cabin-notebook.js', 'js/components/cabin-clue-art.js', 'css/santa.css'].map(read));
  const { CLUE_ART, CLUE_ICON } = await import(pathToFileURL(path.join(project, 'js/components/cabin-clue-art.js')).href);
  const { NOTEBOOK } = await import(pathToFileURL(path.join(project, 'js/data/cabin-clues.js')).href);
  assert.deepEqual(Object.keys(NOTEBOOK).filter(id => typeof CLUE_ART[CLUE_ICON[id]] !== 'function'), [], 'Every clue has a picture drawn for it');
  assert.deepEqual(Object.keys(CLUE_ICON).sort(), Object.keys(NOTEBOOK).sort(), 'No picture for a clue the book does not have');
  assert.ok(book.includes('picture.style.backgroundImage = clueIcon(CLUE_ICON[id]);') && art.includes('if (!images.has(key))') && !art.includes('innerHTML'), 'The sticker shows its picture, each cut into an image once');
  assert.ok(css.includes('.notebook-card[data-state="open"] .clue-item.is-fresh > .clue-sticker { animation: sticker-slap') && book.includes("card.dataset.state = 'turning';"), 'A clue just found is stuck on once its page lies open, not under a turning leaf');
  // By the goal on the "now" page, a picture of what the story is waiting on; a new goal's pops in once as the book opens.
  const { GOAL_ART } = await import(pathToFileURL(path.join(project, 'js/components/cabin-clue-art.js')).href), { GOALS } = await import(pathToFileURL(path.join(project, 'js/data/cabin-clues.js')).href);
  const { SIDE } = await import(pathToFileURL(path.join(project, 'js/data/cabin-clues.js')).href);
  assert.deepEqual(Object.keys(GOAL_ART).sort(), [...Object.keys(GOALS), ...Object.keys(SIDE)].sort(), 'Every goal (and side line) has its picture');
  assert.ok(book.includes('picture.style.backgroundImage = goalPicture(now);') && book.includes('goalFresh = goal(progress) !== goalRead; goalRead = goal(progress);') && css.includes('.notebook-card[data-state="open"] .goal-picture.is-fresh { animation: goal-pop'), 'The goal has its picture, and a new one pops in once');
});
await test('Santa 線索本封面的章節郵票：過一章蓋一枚，下一章是剪影，章末的疑問寫在目標下面', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [book, css] = await Promise.all(['js/components/cabin-notebook.js', 'css/santa.css'].map(read));
  const { CHAPTERS, chaptersDone } = await import(pathToFileURL(path.join(project, 'js/services/cabin-story.js')).href);
  const { readProgress } = await import(pathToFileURL(path.join(project, 'js/services/cabin-progress.js')).href);
  const { WONDER } = await import(pathToFileURL(path.join(project, 'js/data/cabin-clues.js')).href);
  assert.deepEqual(CHAPTERS, ['yard', 'house', 'room', 'jobs', 'choice']); assert.ok(CHAPTERS.every(id => WONDER[id]), 'Each chapter leaves a question');
  const start = readProgress(null); assert.deepEqual(chaptersDone(start), []); assert.deepEqual(start.stamped, []);
  start.story.opened = true; start.story.told = true; assert.deepEqual(chaptersDone(start), ['yard', 'house', 'room'], 'The bookcase opened and the secret told: three chapters');
  start.finale.endings.push('A'); assert.deepEqual(chaptersDone(start), ['yard', 'house', 'room', 'choice'], 'Leaving without joining makes the last choice without the substitute\'s work');
  assert.deepEqual(readProgress({ getItem: () => JSON.stringify({ stamped: ['yard', 'nope', 'room'] }) }).stamped, ['yard', 'room'], 'The stamps on the cover are kept with the save');
  assert.ok(book.includes("pressed = finished.filter(id => !progress.stamped.includes(id))") && book.includes('progress.stamped = [...finished]; save();') && book.includes("slot.dataset.state = finished.includes(chapter) ? 'done' : chapter === next ? 'next' : 'later';"), 'A stamp is pressed on once, the next chapter shows as a shadow');
  assert.ok(css.includes('.notebook-card[data-state="shut"] .cover-stamp.is-new :is(.stamp-frame, .stamp-art) { animation: cover-stamp-land') && css.includes('.cover-stamp[data-state="next"] .stamp-art { filter: brightness(0) opacity(.2); }'), 'Pressed on while the book is still shut; the next a faint shadow');
  assert.ok(book.includes("WONDER.jobs[progress.finale.twist ? 0 : 1]") && book.includes("element('p', 'notebook-wonder', help, wonder)"), 'What the last chapter left you wondering is written under the goal');
});
await test('Santa 卡住時的場景暗示：一分鐘沒有進展、沒開卡片，才由目標那一樣東西自己動一下；不說話、只用位移與轉動、看得到才動、減少動態時不動', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [play, scene, art] = await Promise.all(['js/components/cabin-play.js', 'js/components/cabin-scene.js', 'js/components/cabin-art.js'].map(read));
  const { beckon, homeShelf } = await import(pathToFileURL(path.join(project, 'js/services/cabin-story.js')).href);
  const { readProgress } = await import(pathToFileURL(path.join(project, 'js/services/cabin-progress.js')).href);
  assert.ok(play.includes('const QUIET = 30000, EVERY = 20000, AFTER = 8000, SETTLE = 1500, FREE = 2500;') && play.includes('quiet = Date.now(); writeProgress(progress, storage); notebook?.check();'), 'Half a minute with nothing new saved (every save starts it over), then one move every twenty seconds');
  assert.ok(play.includes("const carded = () => [...stage.querySelectorAll('article:not(.is-leaving), dialog[open], .cabin-chat:not(.is-folded)')].some(node => node.getClientRects().length);") && play.includes('if (covered) { busy = now; if (notebook.tuck()) owed = true; }') && play.includes('if (still() || document.hidden || now - quiet < QUIET || now - beckoned < EVERY || now - busy < AFTER) return;'), 'Nothing moves while a card, the clue book, Santa\'s talk or an ending is open (nor for a few seconds after), the page is hidden, or motion is reduced');
  const calls = play.slice(play.indexOf('const calls = setInterval'), play.indexOf('function start(id)'));
  assert.ok(calls.includes('beckon(progress, cabin.where, { used, calling: !mail.seen, home: cabin.santaHome, turn: turns })') && !/say\(|textContent|announce\(|sound\./.test(calls), 'The thing moves; nothing is said or sounded');
  assert.ok(play.includes('destroy() { clearInterval(calls);'), 'The timer goes with the page');
  // Whatever the story can name, the scene can move: a known move each, a second or two, ending where it rests.
  const kinds = Object.keys(Function(`return ${scene.match(/const BECKON = (\{[^}]+\});/)[1]}`)());
  const states = [];
  for (const place of ['yard', 'room', 'little']) for (const turn of [0, 1, 2, 3, 4]) {
    const base = readProgress(null), add = (changes, used = new Set()) => states.push([Object.assign(readProgress(null), changes), place, { used, turn }]);
    add({}); add({ bag: { held: ['lichen'], used: [] } }); add({ bag: { held: [], used: ['lichen'] } }); add({ bag: { held: ['key'], used: ['lichen'] } }); add({ bag: { held: ['key', 'handle'], used: ['lichen'] } });
    const yard = { held: ['key', 'matches'], used: ['lichen', 'handle'] }, known = { ...base.story, opened: true, left: true, seen: ['tags', 'log', 'rules'], told: true };
    add({ bag: yard }); add({ bag: yard }, new Set(['hearth', 'desk'])); add({ bag: yard, story: { ...base.story, left: true, shelf: homeShelf() } });
    add({ bag: yard, story: { ...base.story, opened: true, left: true, seen: ['tags'] } }); add({ story: { ...known, told: false } }); add({ story: known });
    for (const tasks of [[], ['lichen'], ['lichen', 'hay']]) add({ story: known, volunteer: { mark: 'J', tasks } });
    add({ story: known, volunteer: { mark: 'J', tasks: ['lichen', 'hay'] }, finale: { ...base.finale, twist: true } }); add({ story: known, volunteer: { mark: 'J', tasks: [] }, desk: { ...base.desk, sorted: true } });
  }
  const named = new Set(states.map(args => beckon(...args)).filter(Boolean).map(id => id.startsWith('book-') ? 'book' : id));
  assert.deepEqual([...named].filter(kind => !kinds.includes(kind)), [], 'Every thing the story names has a move in the scene');
  assert.ok(['mailbox', 'reindeer', 'trough', 'snow-pile', 'hoist-tag', 'door', 'hearth', 'book', 'bookcase', 'secret-log', 'chair', 'register', 'sleigh', 'wheel'].every(kind => named.has(kind)), 'The yard, the room, the bookcase, the little room and the jobs each have theirs');
  assert.ok(scene.includes('if (motion.matches || calling || trip || story.scripted || !BECKON[kind] || !thing || !showing(thing)) return false;'), 'Only one thing at a time, only in sight, never under reduced motion or while walking');
  assert.ok(scene.includes('if (calling && t - calling.at >= calling.length) { calling = null; delete stage.dataset.beckon; }') && scene.includes('const shiver = (u, turns, size) => Math.sin(u * Math.PI * turns) * size * (1 - u);'), 'Each move dies away and ends just where the thing rests');
  const moves = scene.slice(scene.indexOf('// Things calling the visitor over.'), scene.indexOf('// The mailbox calling:'));
  assert.ok(!/intensity|\.color\.|glow|sheen/.test(moves) && !/leap[^;\n]*(intensity|opacity)/.test(scene), 'Moves, not light: nothing glows or brightens to call');
  // The register's top page and the old record book are sheets of their own, so they can move without the table.
  assert.ok(art.includes("{ id: 'secret-page', w: .112, h: .124, px: 1200,") && art.includes("draw: registerPage, room: true, secret: true }") && art.includes("draw: recordBook, room: true, secret: true }"), 'The register page and the record book are their own sheets on the table');
  const desk = art.slice(art.indexOf('export function secretDesk'), art.indexOf('export function registerPage'));
  assert.ok(!desk.includes('#6b2a2a') && art.slice(art.indexOf('export function recordBook')).includes("fill: '#6b2a2a'"), 'The record book is drawn once, on its own sheet');
});
await test('Santa 試玩回饋（11/20）：做完一件事，線索本旁滑出下一步；院子點雪橇就去裝；餵食表不擋麋鹿；裝雪橇卡片放得進舞台；交接表成為線索；分到一半的信會留著', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [play, book, page, feed, sleigh, secret, css, paper] = await Promise.all(['js/components/cabin-play.js', 'js/components/cabin-notebook.js', 'js/santa.js', 'js/components/cabin-feed.js', 'js/components/cabin-sleigh.js', 'js/components/cabin-secret.js', 'css/santa.css', 'js/components/cabin-paper.js'].map(read));
  const { NOTEBOOK, NEXT, CLUE_PLACES, GOAL_CLUES, GOALS } = await import(pathToFileURL(path.join(project, 'js/data/cabin-clues.js')).href);
  const { NIGHTS, YARD, TASKS } = await import(pathToFileURL(path.join(project, 'js/services/cabin-story.js')).href);
  const { CLUE_ICON } = await import(pathToFileURL(path.join(project, 'js/components/cabin-clue-art.js')).href);
  const { PROPS } = await import(pathToFileURL(path.join(project, 'js/components/cabin-world.js')).href);
  // What comes next: once the story has got further, as soon as no card is open; from the clue book, in the visitor's hand.
  assert.ok(play.includes('const now = milestone(progress); if (now !== reached) { reached = now; owed = true; owedAt = Date.now(); }') && play.includes("if (owed && !document.hidden && now - owedAt >= 1500 && now - busy >= SETTLE && !layer.querySelector('.volunteer-stamp') && ['inside', 'outside', 'secret'].includes(cabin.view)) { owed = false; notebook.remind(); }"), 'Something done that moves the story on: the note comes a second and a half later, below any caption, once no card is open, and not in a close-up game');
  // One thing at a time, and nothing vanishes (docs/SANTA-POLISH-1212.md 11): captions last as long as it takes to read
  // them and lift away, stand clear of cards, above them; the note goes back into the book after 7 s; a card put away folds.
  assert.ok(play.includes('const readFor = text => Math.min(8000, Math.max(3500, 2000 + [...text].length * 180));') && play.includes("caption = element('p', 'cabin-caption', stage)") && play.includes('notebook?.relay(); // (the clue book') && play.includes("ghost.classList.add('is-leaving'); ghost.inert = true;") && book.includes('const NOTE_UP = 7000') && css.includes('@keyframes card-out') && css.includes('.notebook-next.is-leaving { transform-origin: 100% 0;'), 'Captions are timed and kept clear of cards; the note and the cards fold away');
  assert.ok(book.includes("const jotting = element('button', 'notebook-next', stage);") && book.includes('jotted = Date.now(); holdNote(NOTE_UP);') && book.includes('if (!jotting.hidden && Date.now() - jotted > 4000) putAway();') && book.includes('jotting.hidden = true; jotting.classList.remove(\'is-leaving\'); open();') && book.includes("[button, stage.querySelector('.cabin-caption'), stage.querySelector('.chat-fold'), stage.querySelector('.cabin-chat.is-calling .chat-call')]"), 'A note under the clue book (and anything else up there) until something more is done; tapped, the book opens');
  assert.ok(YARD.every(id => NEXT.places[id]) && NEXT.jobs && NEXT.asked && GOALS.choose.task.includes('回小屋'), 'The yard\'s places and the jobs by name; the way back to the cabin said where it is needed');
  assert.ok(paper.includes('.shift-pin, .shift-file, .notebook-next, .rack-log, .sleigh-route\', \'pinned\']') && css.includes('.notebook-next[hidden] { display: none; }'), 'The note is pinned paper');
  // The sleigh tapped in the yard: over to it, its rack open.
  assert.ok(PROPS.some(prop => prop.id === 'sleigh') && page.includes("else if (id === 'sleigh' && play?.canLoad) play.loadSleigh();") && play.includes("loadSleigh() { loadNext = true; cabin.setView('reindeer'); },") && sleigh.includes('if (openNow) later(300, open);'), 'Tapping the sleigh in the yard takes a volunteer to it with its rack open');
  // The feeding table beside the basket on a wide screen, put away once done; the sleigh's card side by side, never taller than the stage.
  assert.ok(css.includes('.feed-tray:has(.feed-slip) { display: grid; grid-template-columns: auto auto; grid-template-areas: "slip meter" "slip basket";') && feed.includes("table?.classList.add('is-done'); later(2600, () => table?.remove());"), 'The feeding table sits beside the basket and goes once the job is done');
  assert.ok(css.includes('.sleigh-card { display: grid; grid-template-columns: auto 1fr; align-items: center; column-gap: 1rem; max-height: calc(100% - 1.2rem); overflow-y: auto; }'), 'The sleigh\'s card fits the stage');
  // The shift log, put right, is a clue: who flew each half of each night, as the log has it.
  const log = NOTEBOOK['shift-log'];
  assert.ok(log && NIGHTS.every(([night, first, second]) => log.text.includes(`${night} 前半夜 ${first}.、後半夜 ${second}.`)) && CLUE_ICON['shift-log'] === 'clipboard' && CLUE_PLACES.find(([id]) => id === 'room')[2].includes('shift-log') && GOAL_CLUES.jobs.includes('shift-log'), 'The shift log as a clue, with its picture, for the letters');
  assert.ok(secret.includes("learn('log'); clue('shift-log');"), 'Written in the clue book when the log is put right');
  // The rack: letters already in a pigeonhole stay there while something else is looked at.
  assert.ok(secret.includes("const keep = () => { desk.rack = desk.sorted ? {} : { ...placed }; save(); };") && secret.includes('const was = desk.sorted ? mailFor(id) : sortsTo(id, desk.rack[id]) ? desk.rack[id] : null;'), 'Sorting half done is kept');
  assert.equal(TASKS.length, 4);
});
await test('Santa 降臨小屋：走到窗台前，小屋彈出成立體的倒數日曆盒；24 格大小形狀各不相同、號碼不照順序，一天一扇，未來的只抖一下，打開的記在存檔', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [box, play, page, html, paper, css] = await Promise.all(['js/components/cabin-advent.js', 'js/components/cabin-play.js', 'js/santa.js', 'santa.html', 'js/components/cabin-paper.js', 'css/santa.css'].map(read));
  const { WINDOWS } = await import(pathToFileURL(path.join(project, 'js/data/cabin-advent.js')).href);
  const { ADVENT_ART, CLUE_ART, GOAL_ART } = await import(pathToFileURL(path.join(project, 'js/components/cabin-clue-art.js')).href);
  const { adventLit, ROOM_SPOTS } = await import(pathToFileURL(path.join(project, 'js/components/cabin-art.js')).href);
  const { SLOTS } = await import(pathToFileURL(path.join(project, 'js/components/cabin-advent.js')).href);
  const { readProgress } = await import(pathToFileURL(path.join(project, 'js/services/cabin-progress.js')).href);
  assert.ok(WINDOWS.every(({ art }) => ADVENT_ART[art] ?? CLUE_ART[art] ?? GOAL_ART[art]), 'Every window has a picture to show');
  assert.equal(adventLit(new Date(2026, 11, 7)), 7, 'The house on the sill lights as many windows as can be opened');
  assert.deepEqual(readProgress(null).advent, [], 'A new save has no window opened');
  // A place in the room of its own: the window, the list and the little house all lead there.
  // 2026-11-23: the advent calendar is off the Santa page (kept for the vending machine page): the module is still here,
  // nothing on this page leads to it, and the window sill's little house is a decoration.
  assert.ok(!ROOM_SPOTS.some(spot => spot.id === 'advent') && !page.includes("setView('advent')") && !page.includes("'advent'") && !html.includes('data-spot="advent"') && !play.includes('adventGame') && box.includes('export function adventGame('), 'The advent calendar is kept, but not on the Santa page');
  // The box: twenty-four doors of all sorts and sizes, out of order, inside the box, none overlapping, none too small to tap.
  assert.deepEqual(SLOTS.map(slot => slot.day).sort((a, b) => a - b), Array.from({ length: 24 }, (_, i) => i + 1));
  assert.ok(new Set(SLOTS.map(slot => slot.kind)).size >= 6 && new Set(SLOTS.map(slot => slot.w * slot.h)).size >= 10, 'Doors of many kinds and sizes');
  assert.ok(SLOTS.some((slot, i) => i && slot.day !== SLOTS[i - 1].day + 1) && SLOTS.find(slot => slot.day === 24).kind === 'arch', 'Numbered out of order; Christmas Eve is the front door');
  assert.ok(SLOTS.every(({ x, y, w, h, layer }) => { const edge = layer === 'frame' ? 14 : 28; return x >= edge && y >= 28 && x + w <= 600 - edge && y + h <= 846 && Math.min(w, h) >= 66; }), 'Inside the box (drawers in its foot), each big enough to tap');
  assert.ok(SLOTS.every((a, i) => SLOTS.slice(i + 1).every(b => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y)), 'No two doors overlap');
  assert.ok(box.includes('if (day > open) {') && box.includes("tell(open ? ADVENT.locked : ADVENT.before(until()), '', showing); return;") && box.includes('progress.advent = [...opened].sort((a, b) => a - b); save();'), 'A day to come only rattles; one opened is saved');
  // Paper in layers, doors on their own hinges; nothing pops, leans or swings under reduced motion.
  assert.ok(box.includes("const LAYERS = [['sky', sky], ['house', house], ['front', front], ['frame', frame]];") && css.includes('.advent-layer.is-frame { transform: translateZ(64px); }') && box.includes("paperLayer(side, '0 0 320 560', 'advent-lid is-tall', lidTall, PAPER); paperLayer(side, '0 0 360 168', 'advent-lid is-wide', lidWide, PAPER);") && box.includes("paperLayer(page, '0 0 80 92', '', calendarPage, PAPER);") && !/advent-(flake|star-hung|garland|reindeer)/.test(css), 'Sky, house, snow and box one in front of another, cut from paper; beside it the box\'s lid: the day\'s calendar page and its line under the window with its scene');
  assert.ok(css.includes('.advent-slot[data-hinge="left"][data-state="open"] .advent-door { transform: rotateY(-118deg); }') && css.includes('.advent-slot[data-hinge="down"][data-state="open"] .advent-door { transform: rotateX(-100deg); }'), 'Doors turn on their hinges; presents and drawers fall open');
  assert.ok(/@media \(prefers-reduced-motion: no-preference\) \{\n  \.advent-door \{ transition/.test(css) && box.includes("if (!still && matchMedia('(pointer: fine)').matches) {"), 'Under reduced motion nothing moves');
});
await test('Santa 降臨小屋第二版：開過的日子可以再看；英文標題；盒蓋上的拱窗是那天的互動紙雕小場景（24 天加封面），手機打開時升起卡片；只連到 Intro 地圖上真的有的國家', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [box, scenes, css, paper, intro, postcards, scroll, introHtml, introCss, map] = await Promise.all(['js/components/cabin-advent.js', 'js/components/cabin-advent-scenes.js', 'css/santa.css', 'js/components/cabin-paper.js', 'js/intro.js', 'js/components/intro-postcards.js', 'js/components/intro-scroll.js', 'intro.html', 'css/intro.css', 'js/components/intro-map.js'].map(read));
  const { ADVENT, WINDOWS } = await import(pathToFileURL(path.join(project, 'js/data/cabin-advent.js')).href);
  const { ADVENT_SCENES, coverScene, SCENE } = await import(pathToFileURL(path.join(project, 'js/components/cabin-advent-scenes.js')).href);
  const { introCultures } = await import(pathToFileURL(path.join(project, 'js/data/intro-cultures.js')).href);
  const { postcardScenes } = await import(pathToFileURL(path.join(project, 'js/components/intro-postcard-art.js')).href);
  // A door once opened is tapped again, or the picture behind it, and its day comes back in the lid.
  assert.ok(box.includes("on(door, 'click', look); on(picture, 'click', () => { if (opened.has(day)) look(); });") && css.includes('.advent-slot[data-state="open"] .advent-pic { cursor: pointer; }') && box.includes("place.classList.toggle('is-shown', each === day)"), 'Open days are seen again; the day shown has a soft light');
  assert.ok(ADVENT.title === 'Advent Calendar' && box.includes("const title = element('h3', 'advent-title', side, ADVENT.title); title.lang = 'en';") && box.includes('box.setAttribute(\'aria-label\', ADVENT.name);'), 'The lid\'s title is in English, the box still named 降臨小屋 for screen readers');
  // The window: a paper frame drawn over the day's scene, cut to the frame's arch by a mask (no round CSS shape).
  assert.ok(box.includes("paperLayer(pane, FRAME, 'advent-frame', windowFrame, PAPER);") && css.includes("mask: var(--arch) center / 100% 100% no-repeat;") && css.includes("A140 52.8 0 0 1 280 52.8") && box.includes('M0 240V52.8A140 52.8 0 0 1 280 52.8V240Z'), 'Scene and frame share one arch');
  assert.ok(ADVENT_SCENES.length === 24 && typeof coverScene === 'function' && SCENE === '0 0 280 240' && scenes.includes("const layer = (host, draw, origin, paper = PAPER.paper) => paperLayer(host, SCENE, 'advent-cut', draw, { ...PAPER, paper, origin });") && scenes.includes("duration: reduced() ? 1 : duration, delay: reduced() ? 0 : delay"), 'A paper scene for each day and one for the cover, each piece its own layer; under reduced motion a tap still shows its result');
  assert.ok(box.includes("piece.animate(i || replay ? [{ opacity: 0, transform: 'perspective(600px) rotateX(78deg)', transformOrigin: '50% 100%' }") && box.includes('if (staged === next) next.play(0, quiet ? null : sound);') && box.includes("on(tap, 'click', () => { if (!staged) return; rounds = (rounds + 1) % staged.steps;"), 'The scene stands up piece by piece and plays once; each tap plays on');
  assert.ok(box.includes("const up = card.classList.contains('is-up'), again = !first && showing === day;") && box.includes('if (staged === next && !again) return;') && css.includes('.advent-slot[data-state="open"] .advent-pic:hover { scale: 1.1; }'), 'The day already shown, chosen again, plays over; an open picture lifts under the mouse');
  assert.ok(!scenes.includes('Math.random'), 'Each scene plays the same every time');
  // On a phone the window rises on a card when a door is opened, and is put away with 收好.
  assert.ok(box.includes("const raise = () => { if (!compact.matches) return; card.classList.add('is-up'); };") && css.includes('.advent-card.is-up { visibility: visible; transform: none; }') && paper.includes("['.advent-link, .advent-fold', 'tag']"), 'The phone\'s card rises and goes down again');
  // Only the countries the Intro map has are linked, each to its own postcard; Intro opens it from the address.
  assert.ok(WINDOWS.every(({ intro }) => !intro || introCultures.some(culture => culture.id === intro)) && box.includes('link.href = `/intro#${country.id}`;'), 'Links go to a country on the map');
  assert.ok(intro.includes("const linked=introCultures.find(culture=>culture.id===location.hash.slice(1));") && intro.includes("addEventListener('site-loader:done',visit,{once:true})") && scroll.includes('return { open: () => set(true),'), 'Intro unrolls the map and opens the linked postcard once the page shows');
  // The three countries planned on 11/6: Finland (Santa Claus Village, on to the Santa page), the United Kingdom (cracker), Mexico (piñata).
  assert.deepEqual(['finland', 'uk', 'mexico'].filter(id => introCultures.some(culture => culture.id === id) && postcardScenes[id]), ['finland', 'uk', 'mexico']);
  assert.equal(introCultures.length, Object.keys(postcardScenes).length);
  assert.ok(postcards.includes("const link=$('link');if(link){link.hidden=!country.link;") && introHtml.includes('<a class="intro-post-link" data-post="link" href="/santa" hidden></a>') && introHtml.includes('九個裝飾球標出九個地方'), 'Finland\'s postcard leads to the Santa page; the map says nine');
  assert.ok(map.includes("shape('path', { d: BRITAIN, fill: LAND }, parent);") && map.includes("['iceland', 'uk', 'finland', 'taiwan', 'japan', 'newzealand', 'brazil', 'mexico', 'canada']") && introCss.includes(".intro-map-pin[data-country='uk']::after { top:auto;bottom:calc(100% - 4px); }"), 'Britain on the map, the sleigh\'s route through every stop, the British label clear of Iceland\'s');
});
await test('Santa 降臨小屋第三版：盒蓋米色紙上的字排成格子、四邊留一樣的白；「全部關上」把打開的窗關回去重開；手機螢幕矮時盒子縮小、門上的號碼跟著縮小', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [box, css, paper] = await Promise.all(['js/components/cabin-advent.js', 'css/santa.css', 'js/components/cabin-paper.js'].map(read));
  const { ADVENT } = await import(pathToFileURL(path.join(project, 'js/data/cabin-advent.js')).href);
  // The cream sheet's words in a grid: the calendar page beside the line, the tag under them, the count and 全部關上 along its foot.
  assert.ok(box.includes("const paper = element('div', 'advent-paper', side), page = element('div', 'advent-page', paper);") && box.includes("const tally = element('div', 'advent-tally', paper), count = element('p', 'advent-count', tally);") && css.includes('.advent-paper { position: absolute; top: 56.8%; left: 7.5%; right: 7.5%; bottom: 4.3%; display: grid;') && css.includes('.advent-note { grid-area: 1 / 2; margin: 0;') && !/\.advent-note \{ position: absolute/.test(css), 'The words are laid out on the sheet, not pinned at fixed spots');
  assert.ok(box.includes("shape('rect', { x: 24, y: 318, width: 272, height: 218, rx: 3, fill: CREAM }, g);") && css.includes('.advent-stage { position: absolute; left: 7%; top: 11%; width: 86%;'), 'A taller sheet under a slightly smaller window');
  assert.ok(box.includes('if (compact.matches) { paper.prepend(title);') && css.includes('.advent-paper .advent-title { position: static; grid-area: 1 / 2;') && css.includes('.advent-count-lead { display: none; }'), 'On the strip the title joins the words; a narrow lid leaves out 打開了');
  // 全部關上: shown while a door is open; the doors swing shut from the last day back, the save forgets them, the lid rests again.
  assert.ok(ADVENT.shut === '全部關上 ↺' && box.includes("const shut = element('button', 'advent-shut', tally, ADVENT.shut); shut.type = 'button'; shut.setAttribute('aria-label', ADVENT.shutLabel);") && box.includes('shut.hidden = !opened.size;') && css.includes('.advent-shut[hidden] { display: none; }'), 'A kraft button to shut every door, there only while one is open');
  assert.ok(box.includes('opened.clear(); progress.advent = []; save(); counted();') && box.includes('later(swing, () => place.classList.remove(\'is-closing\', \'is-shown\'));') && box.includes("rest({ quiet: true, delay: 300 }); home();") && box.includes('rest({ quiet: true, delay: 1000 });'), 'The doors shut one after another, the save forgets them, and the lid goes back to how it stands before any is opened');
  assert.ok(paper.includes("['.advent-shut', 'kraft']") && css.includes(".advent-shut::after { content: ''; position: absolute; inset: min(0px, calc((100% - 44px) / 2)); }"), 'Cut from kraft paper, 44px tall to a finger');
  // A short phone: the box gets smaller so the lid under it is not cut off, and the doors' numbers shrink with it.
  assert.ok(css.includes('.advent-box { height: auto; width: min(100%, 22.5rem, (100cqh - .5rem - min(100cqw, 22.5rem) * 168 / 360) * 600 / 860); }') && /\.advent-scene \{[^}]*container-type: size;/.test(css), 'The box leaves room for its lid on a short phone');
  assert.ok(css.includes('scale: var(--num-scale, 1);') && box.includes("box.style.setProperty('--num-scale', String(Math.max(.6, Math.min(1, entry.contentRect.width / 400))))") && css.includes('place-content: center; place-items: center; white-space: nowrap; line-height: 1;') && box.includes('sized.disconnect();'), 'The numbers shrink with a smaller box and the watch on its size ends with it');
});
await test('Santa 降臨小屋第三版的動態：全部關上由上往下一次順順關好、門後小圖不會跑到關好的門前；盒子跟著滑鼠慢慢傾斜；回到房間不黑屏，盒子收回小屋後鏡頭才倒退、最後慢慢轉身', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [box, css, scene] = await Promise.all(['js/components/cabin-advent.js', 'css/santa.css', 'js/components/cabin-scene.js'].map(read));
  // 全部關上: one sweep from the top of the box down (by each door's height in the box), no bounce, pictures held still.
  assert.ok(box.includes('const closing = [...opened].map(day => ({ day, at: still ? 0 : doors.get(day).y / H * 600 })), swing = still ? 0 : 760;') && css.includes('.advent-box.is-shutting .advent-door { transition: transform .76s cubic-bezier(.45, 0, .2, 1); }') && css.includes('.advent-slot.is-closing .advent-pic:is(.is-bob, .is-spin, .is-swing, .is-twinkle) { animation-play-state: paused; }'), 'The doors shut in one smooth sweep from the top down, each picture holding still until its door is over it');
  // A door 2px in front of its layer, its picture halfway: never one plane, so the picture is never drawn over its shut door.
  assert.ok(css.includes('.advent-slot.is-house { transform: translateZ(26px); }') && css.includes('.advent-layer.is-house { transform: translateZ(24px); }') && css.includes('.advent-pic { position: absolute; inset: 14%; background: no-repeat center / contain; transform: translateZ(-1px); pointer-events: auto; }'), 'Door, picture and layer each on a plane of their own');
  assert.ok(css.includes('.advent-layer, .advent-layer .art-layer, .advent-layer img { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }') && css.includes('.advent-slot { position: absolute; transform-style: preserve-3d; pointer-events: none; }'), 'Only doors and pictures take a tap; the paper in front lets it through');
  // The lean eases after the pointer: the pop, kept at its end, would make every move of the mouse a jump.
  assert.ok(box.includes("on(box, 'animationend', event => { if (event.animationName === 'advent-pop') box.classList.remove('is-popping'); });") && css.includes('.advent-tilt { transition: transform .35s ease-out; }'), 'Once popped up, the box leans after the mouse smoothly');
  // Leaving: no dark; the box folds back into the little house as the dusk lifts, the eye waiting, then backing away and turning.
  assert.ok(css.includes('.advent-scene.is-leaving::before { animation: advent-dawn .9s ease-in-out forwards; }') && css.includes('@keyframes advent-dawn { to { opacity: 0; } }') && !css.includes('advent-dip') && css.includes('.advent-scene.is-leaving .advent-tilt { animation: advent-fold .9s cubic-bezier(.45, 0, .55, 1) forwards; }') && box.includes("scene.classList.add('is-leaving'); setTimeout(() => scene.remove(), 950);"), 'The box folds away as the room brightens, with no dark in between');
  assert.ok(scene.includes("if (VIEWS[from]?.glide && !VIEWS[name]?.glide) { travelRate = 2.2; glideTimer = setTimeout(() => { toEye(true); turnTimer = setTimeout(() => turn(true), 1100); }, 900); return; }") && scene.includes('aim(name, from); onView(name); wake();') && scene.includes('Math.min(1, (clock - eased) / .6)') && scene.includes('clearTimeout(turnTimer); clearTimeout(returnTimer);'), 'The eye waits for the box, backs away from standing, then turns slowly; a drag takes the turn back');
});
await test('Santa 降臨小屋第 24 扇（大門）：打開時站得跟房子差不多垂直、背面是門的內側，門板停在雪地線下方一點；月亮旁的小金點是星星', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [box, css, art] = await Promise.all(['js/components/cabin-advent.js', 'css/santa.css', 'js/components/cabin-clue-art.js'].map(read));
  const { SLOTS } = await import(pathToFileURL(path.join(project, 'js/components/cabin-advent.js')).href);
  const door = SLOTS.find(slot => slot.day === 24), foot = Number(/const ARCH_FOOT = (\d+);/.exec(box)?.[1]);
  // The snow drift's line under the front door (front(): its smooth curve on from the first bend), and the door's foot.
  const [, , , cx, cy, x1, y1, x2, y2] = /d: 'M(\d+) (\d+)Q(\d+) (\d+) (\d+) (\d+)T(\d+) (\d+)Q/.exec(box).map(Number), [qx, qy] = [2 * x1 - cx, 2 * y1 - cy];
  const snow = Array.from({ length: 201 }, (_, i) => i / 200).map(t => [(1 - t) ** 2 * x1 + 2 * (1 - t) * t * qx + t * t * x2, (1 - t) ** 2 * y1 + 2 * (1 - t) * t * qy + t * t * y2]).filter(([x]) => x >= door.x && x <= door.x + door.w);
  const lowest = Math.max(...snow.map(([, y]) => y)), bottom = door.y + door.h - foot;
  assert.ok(snow.length > 50 && bottom - lowest >= 4 && bottom - lowest <= 10, `Shut, the snow hides the door's foot even leaning; open, the door ends just under the snow line (${(bottom - lowest).toFixed(1)})`);
  assert.ok(box.includes('const foot = h - ARCH_FOOT;') && box.includes("shape('path', { d: `M0 ${foot}V${w / 2}A${w / 2} ${w / 2} 0 0 1 ${w} ${w / 2}V${foot}Z`, fill: colour }, g);") && box.includes("shape('path', { d: `M0 ${foot}V${w / 2}A${w / 2} ${w / 2} 0 0 1 ${w} ${w / 2}V${foot}Z`, fill: RED_DARK }, g);"), 'The front door and its inside both stop at the foot; its inside is a darker red');
  assert.ok(box.includes("line(`M${w * .7} ${y}H${w - 2}`, GOLD_DARK, g, 5);") && box.includes("shape('circle', { cx: w * .2, cy: h * .62, r: 6, fill: 'none', stroke: GOLD, 'stroke-width': 2.4 }, g);"), 'Seen from behind, the hinges are on the right and the ring by the free edge');
  const arch = '.advent-slot[data-kind="arch"][data-state="open"] .advent-door { transform: rotateY(-106deg); }', left = '.advent-slot[data-hinge="left"][data-state="open"] .advent-door { transform: rotateY(-118deg); }';
  assert.ok(css.includes(arch) && css.indexOf(arch) > css.indexOf(left), 'The front door opens to about square with the house, after the rule for the other doors');
  assert.ok(art.includes('for (const [x, y] of [[33, 8], [8, 9], [36, 28]]) star(g, x, y, 2.6);'), 'The stars round the full moon are stars, not dots that look like handles');
});
await test('Santa 房間的紙片不共用一個平面：窗台小屋的紙邊不再和窗框、月曆和雪花吊飾的紙邊不再和牆疊在同一個深度，鏡頭一動就互相搶著閃', async () => {
  const { BOARDS, EDGE } = await import(pathToFileURL(path.join(project, 'js/components/cabin-art.js')).href);
  const scene = await fs.readFile(path.join(project, 'js/components/cabin-scene.js'), 'utf8');
  assert.ok(EDGE > 0 && scene.includes('edge.position.z = -EDGE;'), "Each sheet's paper edge lies EDGE behind it");
  // Each sheet standing square to a room wall, and the walls: the plane it is drawn in, its edge's, and the patch it covers
  // (not what turns: the tree faces the eye, the chair rocks, rigs swing).
  const layers = BOARDS.filter(board => board.room && board.at && !board.flat && !board.rig && !board.chair && !board.secret && !board.clones && !board.billboard && !board.texture && Math.abs(Math.sin((board.turn ?? 0) * 2)) < 1e-9).flatMap(board => {
    const turn = board.turn ?? 0, side = Math.round(Math.sin(turn)) ? 0 : 2, sign = Math.round(Math.sin(turn) + Math.cos(turn)), mid = board.at[2 - side], y = board.at[1];
    const span = [mid - board.w / 2, mid + board.w / 2, ...(board.center ? [y - board.h / 2, y + board.h / 2] : board.hang ? [y - board.h, y] : [y, y + board.h])];
    return [{ id: board.id, side, plane: board.at[side] + sign * (board.nudge ?? 0), span }, ...(board.kind ? [] : [{ id: board.id, edge: true, side, plane: board.at[side] - sign * EDGE, span }])];
  });
  const shared = [];
  for (const [i, a] of layers.entries()) for (const b of layers.slice(i + 1)) {
    const [a0, a1, a2, a3] = a.span, [b0, b1, b2, b3] = b.span;
    if (a.id !== b.id && a.side === b.side && Math.abs(a.plane - b.plane) < .0009 && a0 < b1 && b0 < a1 && a2 < b3 && b2 < a3) shared.push(`${a.id}${a.edge ? '（紙邊）' : ''} × ${b.id}${b.edge ? '（紙邊）' : ''}`);
  }
  assert.ok(layers.some(layer => layer.id === 'decor-advent' && layer.edge) && layers.some(layer => layer.id === 'left'), 'The walls and the sheets on them are all looked at');
  assert.deepEqual(shared, [], 'No two overlapping sheets on a wall (or a sheet and the wall) share a plane, their paper edges included');
});
await test('Santa 11/22 回饋：線索本貼著雪人拍立得；找齊五個吊飾是一段小紙劇場；走到一個結局，其他結局也打開', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [book, ornaments, play, css, secret, stamps] = await Promise.all(['js/components/cabin-notebook.js', 'js/components/cabin-ornaments.js', 'js/components/cabin-play.js', 'css/santa.css', 'js/components/cabin-secret.js', 'js/components/cabin-ending-stamps.js'].map(read));
  const { GOALS } = await import(pathToFileURL(path.join(project, 'js/data/cabin-clues.js')).href);
  // The polaroid from the hat rack, taped in under its sticker (cut once), opened and shut with its words.
  assert.ok(book.includes("const photo = id === 'snowman-photo' ? snapshot(item) : null; if (photo) photo.hidden = text.hidden;") && book.includes('if (photoCut) photo.append(photoCut.cloneNode(true));') && book.includes('if (photo) photo.hidden = text.hidden;') && secret.includes("picture.setAttribute('aria-label', NOTES.photo);"), 'The snowman polaroid is in the clue book with its picture, read out the same as on the hat rack');
  // The tree: the room dims; each part is a layer of its own with its own time; a tick as each ornament catches, a jingle
  // for yours; what it says about yours waits until it is there.
  assert.ok(ornaments.includes('export const TRIM = { drop: [1, 1.35, 1.7, 2.05, 2.4], hang: .55, lit: 2.9, star: 3.5, mine: 3.9, lower: 1, fall: 4.9 };') && ['tree-halo', 'tree-body', 'tree-strand', 'tree-rays', 'tree-star'].every(name => ornaments.includes(`'0 0 200 240', '${name}'`)) && ornaments.includes("const glint = element('span', 'tree-spark', card);") && ornaments.includes("element('span', 'tree-bit', fall)"), 'The tree is trimmed in layers, each with its time');
  assert.ok(play.includes("const dusk = element('div', 'tree-dusk', layer)") && play.includes("TRIM.drop.forEach(at => later((at + TRIM.hang) * 1000, () => sound.play('pick')));") && play.includes("later(landed * 1000, () => sound.play('jingle'));") && play.includes("then(' tree-last', '從今天起，你也是我們的一員。', landed + .7);"), 'Sounds as the ornaments catch; the last words once yours is on');
  const tree = css.slice(css.indexOf('/* 找齊五個吊飾'), css.indexOf('@keyframes ornament-in')), calm = tree.indexOf('@media (prefers-reduced-motion: no-preference) {');
  assert.ok(calm > 0 && !tree.slice(0, calm).includes('animation'), 'It moves only without reduced motion; with it, the tree stands trimmed');
  const frames = css.match(/@keyframes tree-[a-z]+ \{[^\n]*\}/g) ?? [];
  assert.ok(frames.length >= 10 && frames.every(frame => !/(top|left|width|height|filter|background|margin)\s*:/.test(frame)), 'Only opacity and transforms move');
  // One ending reached opens the other two, in the clue book and the register (for anyone, signed up or not).
  assert.ok(stamps.includes('open = canWatch(finale, kind)') && book.includes("...(progress.finale.endings.length ? [page => { const box = element('section', 'notebook-endings', page); endingStamps(box, progress.finale, see); return box; }] : []),") && secret.includes('if (finale.endings.length) endingStamps(card, finale, watch);') && play.includes('if (!canWatch(finale, kind)) return;'), 'The row of endings in the book and the register; watching reaches nothing');
  assert.ok(GOALS.endings.task.includes('結局章') && GOALS.endings.hints[0].includes('結局章'), 'The book says the endings can be watched');
});
await test('Santa 11/22 試玩回饋（二）：開場歡迎提示指向郵筒、郵筒跳得明顯；餵食表像釘在穀倉上；抽屜紙條直接疊上；交接表和紀錄並排；路線筆記是第一封；線索本打開時藏起離開鈕；聊天框的花圈改簡潔', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [santa, scene, css, secret, paper, pulley] = await Promise.all(['js/santa.js', 'js/components/cabin-scene.js', 'css/santa.css', 'js/components/cabin-secret.js', 'js/components/cabin-paper.js', 'js/components/cabin-pulley.js'].map(read));
  const { DESK_LETTERS } = await import(pathToFileURL(path.join(project, 'js/data/cabin-letters.js')).href);
  // 12/10: the welcome comes the moment the view has come down; the look-around arrows once it has folded away.
  assert.ok(santa.includes("if (!found.has('mailbox')) { welcomeIn(() => { stopLook = lookAround(() => {}); }); return; }") && santa.includes("if (welcomeDue()) { showTip(); play?.arrived(); return; }") && santa.includes("words(g, 'christmas-village', 260, 46, 472, 16);") && santa.includes("marker.addEventListener('click', () => cabin?.setView('mailbox'));") && santa.includes('welcome?.stop();') && css.includes('.cabin-welcome {'), 'A first visit is welcomed by a paper ribbon, then a tag, with an envelope over the mailbox until the visitor goes there');
  assert.ok(scene.includes('beat = since > 1.6 ? (since - 1.6) % 2.6 : 1,') && scene.includes('Math.abs(Math.sin(hop * Math.PI * 2)) * .17'), 'The mailbox hops higher and more often');
  assert.ok(pulley.includes("cabin.sheetRect('stable', [.385, .52, .465, .635])") && css.includes('.feed-table { animation: none; background: none; rotate: -4deg; }'), 'The feeding table is a small sheet pinned on the barn door');
  assert.ok(css.includes('.drawer-card ~ .cabin-note { z-index: 7; }'), 'The note from the barn drawer opens over the drawer at once');
  assert.ok(secret.includes("const side = element('aside', 'shift-side', desk);") && secret.includes('first?.();') && css.includes('.shift-desk.has-side { grid-template-columns: minmax(0, 26rem) minmax(0, 1fr); align-items: start; }'), 'The notes the shift log needs are beside it, the first one open');
  assert.equal(DESK_LETTERS[0].id, 'route', "Christmas Eve's route is the first letter on the desk");
  assert.ok(css.includes('#cabin-stage:has(.notebook-card) .books-enter { visibility: hidden; }'), 'The leave button is out of the way while the clue book is open');
  const garland = paper.slice(paper.indexOf('function garland('), paper.indexOf('// A paper snowflake'));
  assert.ok(garland.includes("bauble(paper, width * i / 12, at(width * i / 12), 3, 4.2,") && !garland.includes('noise(') && !garland.includes("'stroke-width': 9"), 'The chat card has a plain string of baubles, no fuzzy garland');
});
await test('Santa 書櫃修正：走出門的路上小房間不先消失（門洞不會變成屋外）；書櫃近看時旁邊的搖椅停下、書櫃不招手（左邊不會閃出牆）', async () => {
  const scene = await fs.readFile(path.join(project, 'js/components/cabin-scene.js'), 'utf8');
  assert.ok(scene.includes("secret.visible = story.open > 0 && (indoorView(view) || Boolean(trip && trip.direction !== 'fly'));"), 'The little room stays while the eye walks out through the front door');
  assert.ok(scene.includes('const rocking = THREE.MathUtils.clamp((Math.hypot(eye.x - CHAIR.x, eye.z - CHAIR.z) - .7) / .4, 0, 1);') && scene.includes('* .09) * rocking;'), 'The rocking chair comes to rest with the eye right beside it');
  assert.ok(scene.includes("if (kind === 'bookcase' && view === 'shelf') return false;"), 'Up at the bookcase, it does not call');
});
await test('Santa 前半夜、後半夜說清楚：聖誕村早上六點換日，郵戳日期就是那一晚；值班須知、分信守則、交接表欄名都寫鐘點；開場說今天是聖誕節早上', async () => {
  const { DUTY, LOG, RACK } = await import(pathToFileURL(path.join(project, 'js/data/cabin-secret.js')).href);
  const { NOTEBOOK } = await import(pathToFileURL(path.join(project, 'js/data/cabin-clues.js')).href);
  const { flyer, MAIL } = await import(pathToFileURL(path.join(project, 'js/services/cabin-story.js')).href);
  const [secret, santa] = await Promise.all(['js/components/cabin-secret.js', 'js/santa.js'].map(name => fs.readFile(path.join(project, name), 'utf8')));
  assert.ok(DUTY.lines[0].includes('前半夜 18:00～24:00，後半夜 00:00～06:00') && DUTY.lines[1].includes('過了 24:00 還算同一晚') && RACK.night('12/22', 1) === '12/22 晚・後半夜' && NOTEBOOK['rack-rule'].text === RACK.sign && NOTEBOOK.duty.text.includes('過了 24:00 還算同一晚'), 'The rules say when each half is flown, and past midnight is still that night; each postmark on the rack says its half');
  assert.deepEqual(LOG.spans, ['18:00～24:00', '00:00～06:00']);
  assert.ok(secret.includes("element('span', 'shift-span', element('span', 'shift-head', grid, half), LOG.spans[i])") && secret.includes("element('span', 'shift-date', grid, date);"), 'The shift log shows each half with its hours; each row is its date');
  assert.equal(flyer('12/21', '02:40'), 'O'); assert.ok(MAIL.every(([, date, time]) => flyer(date, time)), 'Every postmark falls in a night on the log');
  assert.ok(santa.includes('今天是聖誕節的早晨。') && santa.includes('聖誕老人終於回到了村莊。'), 'The welcome says the village is on Christmas morning, Santa home from the night');
});
await test('Santa 開場是一張立體書故事卡：緞帶標題和聖誕早晨的話在同一張卡上，立起來、讀完倒回去；碰一下就收起、卡片接住那一下、收起後只剩信封', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [santa, css, paper] = await Promise.all(['js/santa.js', 'css/santa.css', 'js/components/cabin-paper.js'].map(read));
  assert.ok(santa.includes("card = el('div', 'welcome-card', sign), banner = el('div', 'welcome-banner', card);"), 'The ribbon and its words belong to the card');
  assert.ok(santa.includes('const OPENING = { first: .6, read: 9, fold: .7, quick: .4 };') && santa.includes("at(OPENING.first, () => { step('open'); tell(); });") && santa.includes('const done = () => { sign.remove(); follow(); after(); setTimeout(() => guard.abort(), 450); };') && santa.includes('stopLook = lookAround('), 'It stands, is read, then folds away; the envelope comes after; the arrows to look round come every visit (on a first visit, after the welcome)');
  // 12/10: the bellows say what they are for: a paper tag over their handles once the fire is lit, gone after the first press,
  // and two small squeezes to show they move.
  const hearth = await read('js/components/cabin-hearth.js');
  assert.ok(hearth.includes("hint.textContent = '往下壓 ↓'") && hearth.includes('pressed = true; hint.hidden = true;') && hearth.includes('if (cabin.lit && !pressed && hint.hidden) { hint.hidden = false; later(500, demo); later(1500, demo); }') && paper.includes('.hoist-hint, .hearth-hint,'), 'The bellows tag: shown once the fire is lit, gone after the first press');
  // 12/11: the touch that folds it is kept from the village behind (it once walked the visitor in through the door).
  assert.ok(santa.includes("for (const type of ['pointerdown', 'pointerup', 'click']) stage.addEventListener(type, event => { if (type === 'pointerdown') fold(true); swallow(event); }, { capture: true, signal: guard.signal });") && santa.includes("listen(document, 'keydown', () => fold(true), { signal: events.signal });") && santa.includes('setTimeout(() => guard.abort(), 450);'), 'A touch or a key folds it at once; the touch never reaches the village behind');
  assert.ok(css.includes('.cabin-welcome { --card: clamp(19rem, 28vw, 25rem); position: absolute; z-index: 3; inset: 0; pointer-events: none; }') && css.includes('.cabin-welcome[data-step="close"]:not(.is-quick) .welcome-card { pointer-events: none; }') && css.includes('.welcome-banner { position: absolute; left: -11.3%;'), 'Only the standing card takes a touch; the ribbon sits on its top edge');
  const moves = css.slice(css.indexOf('@media (prefers-reduced-motion: no-preference) {\n  .cabin-welcome { transition'));
  assert.ok(moves.indexOf('welcome-stand 1s') > 0 && moves.indexOf('welcome-stand 1s') < moves.indexOf('\n}\n') && css.includes('@keyframes welcome-fold'), 'It stands up and folds down like a pop-up page, only without reduced motion');
  assert.ok(paper.includes("['.welcome-card', 'storycard'],") && paper.includes('storycard(paper, width, height, seed) {'), 'A cream page on kraft, cut from the same paper as the yard\'s other cards');
});
await test('第五頁 Christmas Market：黃昏雪地的老城聖誕市集（照構圖擺放：紙雕拉霸販賣機在前、斜放的木攤與降臨曆小屋、逛市集的小精靈），工坊只從販賣機的舞台展開，四樣作品各自保存', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [html, entry, machine, coloring, advent, scene, css, paper, loader] = await Promise.all(['vending.html', 'js/vending.js', 'js/components/vending-machine.js', 'js/components/vending-coloring.js', 'js/components/vending-advent.js', 'js/components/vending-scene.js', 'css/vending.css', 'js/components/cabin-paper.js', 'js/site-loader.js'].map(read));
  const { ITEMS, CRAYONS, ADVENT, VENDING } = await import(pathToFileURL(path.join(project, 'js/data/vending.js')).href);
  // 2026-11-24: the page became a Christmas market street under a wooden arcade; the coloring desk is a workshop entered
  // from the machine's stage alone (the craft booth that also led there is gone).
  assert.ok(html.includes('data-loader="vending"') && html.includes('data-foreground="vending" data-tone="snow"') && (await fs.readFile(path.join(project, 'src/components/SiteHeader/pages.js'), 'utf8')).includes("['/vending', 'Market']") && html.includes('id="vending-stage" data-state="loading"') && html.includes('id="workshop" hidden') && !html.includes('craft-booth') && !html.includes('machine-dais') && html.includes('<title>Christmas Market — Holy Merry!</title>'), 'Its own page in the navigation, loader and snowy ground; the street and the workshop; the machine stands on the cobbles, no dais');
  assert.deepEqual(ITEMS.map(item => item.id), ['gingerbread', 'snowman', 'tree', 'stocking']); assert.ok(CRAYONS.length >= 9 && CRAYONS.every(crayon => crayon.length === 3) && ADVENT.days.length === 24 && ADVENT.art.length === 24);
  for (const name of ['vending-machine', ...ITEMS.flatMap(({ id }) => [`vending-${id}`, `vending-${id}-button`])]) await fs.access(path.join(project, `assets/models/${name}-web.glb`));
  // 2026-11-24: the machine is a slot machine of card (no Tripo machine or button models any more); a paper button picks,
  // the lever (dragged, or the arrow keys) delivers; it springs, catches at its ratchet's notches, and is put back in order
  // only once the workshop covers it.
  assert.ok(machine.includes("hit.disabled = !['idle', 'chosen', 'ready'].includes(state)") && machine.includes('function change(id) {') && !machine.includes('insertCoin') && !machine.includes('-button`') && machine.includes("handle.setAttribute('role', 'slider')") && machine.includes('handle.setPointerCapture(event.pointerId)') && machine.includes('hold(covered)') && machine.includes('setMeshoptDecoder(MeshoptDecoder)'), 'Pick with a paper button (no coin, no button models), then drag the lever down: a slider with its own hit area');
  const craft = await read('js/components/vending-papercraft.js');
  assert.ok(craft.includes('marqueeGlyphs') && !craft.includes('clippingPlanes') && craft.includes('screenSheet') && craft.includes('new THREE.MeshLambertMaterial({ color: C.curtain, map: grain, transparent: true') && craft.includes('LEVER.bulbs') && !craft.includes('loadAsync'), 'A slot machine of card: CHRISTMAS VENDING in paper letters, doors that slide down (no clipping plane: it cut them away in the square), see-through curtains over a lit screen, five bulbs along the lever');
  assert.ok(machine.includes('DELIVERY') && machine.includes('silhouette(thing, true)') && machine.includes('theatre.tray.add(thing)') && css.includes('.machine-lever { border-radius: 18px; cursor: grab; touch-action: none; }'), 'The thing comes down onto the stage as a shadow behind the curtains; dragging the lever never scrolls the page');
  assert.ok(machine.includes('NOTCHES.find(') && machine.includes('const spring = t =>') && machine.includes('if (pending) putBack();') && css.includes('.vending-stage { position: absolute; z-index: 2; inset: 0; pointer-events: none; }') && css.includes('.machine-hit { position: absolute; z-index: 1; padding: 0; border: 0; border-radius: 50%; background: none; cursor: pointer; pointer-events: auto; }'), 'The lever catches at its notches and springs back; the machine is put back once covered; only its controls take a press');
  assert.ok(entry.includes("if (!event.target.closest('.machine-tray')) return;") && entry.includes("page.style.setProperty('--zoom-x'") && !entry.includes('booth') && css.includes('transform-origin: var(--zoom-x, 50%) var(--zoom-y, 80%);'), 'Taken off the stage, the street leans in and the workshop opens out of that spot');
  // 2026-12-08: the workshop's studio is a React component (src/components/Studio, docs/STUDIO-REACT.md); the machine's
  // button drawings stay in vending-coloring.js.
  const studio = await read('src/components/Studio/Studio.jsx');
  assert.ok(['undo', 'redo', 'reset', 'finish', 'save', 'back'].every(key => VENDING[key]) && coloring.includes("svg('feTurbulence', { type: 'fractalNoise', baseFrequency: '.9 .55'") && coloring.includes('feDisplacementMap') && studio.includes('context.drawImage(under, 0, 0') && studio.includes('context.drawImage(over, 0, 0') && !studio.includes('innerHTML'), 'Undo, redo, reset, finish, save and back; crayon grain and a hand\'s waver; the PNG keeps the paper');
  assert.ok(studio.includes('readWorks(storage,') && studio.includes('writeWorks(storage, list)') && studio.includes('presetFills(PAGES[item].colours, key)') && studio.includes('STICKER_ART[kind]') && studio.includes("phase && 'is-done'"), 'Each thing keeps its own sheet; swatch cards, stickers, and a finish that shows the work off');
  assert.ok(advent.includes("const KEY = 'holy-merry:vending:advent'") && advent.includes('ADVENT_SCENES[day - 1](host)') && advent.includes('note.showModal()') && advent.includes('grid.inert = true') && advent.includes('world.walk({ look: middle.toArray(),') && !advent.includes('innerHTML'), 'A drawer may be pulled out once the house is walked up to; the little thing in it brings up the day\'s paper scene on a card');
  // 2026-12-14: the house goes by the date again (services/cabin-advent.js): a day still to come only rattles and says when
  // it opens; a day already opened stays openable.
  assert.ok(advent.includes("import { daysOpen, today } from '../services/cabin-advent.js'") && advent.includes('!opened.has(day) && day > daysOpen(today()) ? rattle(day) : pull(day)') && advent.includes('ADVENT.notYet(day)') && ADVENT.notYet(20) === '12 月 20 日才能打開喔', 'A drawer opens only once its day has come; one still to come rattles and says when');
  // 2026-11-25: one camera for the whole street (services/perspective.js); later the same day, like Santa's page, stood
  // up in three dimensions, paper boards in one scene seen by one camera.
  const art = await read('js/components/vending-advent-art.js');
  const world = await read('js/components/vending-world-art.js'), square = await read('js/components/vending-square-art.js');
  // 2026-11-27: laid out from a picture of the square (services/market-layout.js puts each thing where the picture has
  // it): the plaza's paper is vending-plaza-art.js; the booths down the lane stand slanted to it in three dimensions.
  const plaza = await read('js/components/vending-plaza-art.js'), layout = await read('js/services/market-layout.js');
  assert.ok(scene.includes("import * as ART from './vending-plaza-art.js';") && !scene.includes('vending-world-art.js') && ['export const SKY', 'export const MOUNTAINS', 'export const TOWN', 'export const CLOUD', 'export const COBBLES', 'export function boothFront(', 'export function boothSide(', 'export function boothAwning(', 'export const PENNANT', 'export const BULB'].every(part => plaza.includes(part)) && ['put(ART.SKY,', 'put(ART.TOWN,', 'ART.CLOUD, spot', 'ART.boothFront(look,', 'ART.boothSide(look,', 'ART.boothAwning(look,', 'put(ART.LAMP,', 'put(ART.EASEL,'].every(part => scene.includes(part)) && ['export function standing(', 'export function backdrop(', 'export function picture('].every(part => layout.includes(part)) && !plaza.includes('PREVIEW') && !scene.includes('PREVIEW'), 'The square as its picture has it, the booths slanted down the lane, each a front, an end wall and an awning');
  // Nothing is cut off at the edge of its picture: a board grows to take in all that is drawn past its box.
  assert.ok(scene.includes('const [bx, by, bw, bh] = art.box, whole = extent(art)') && scene.includes('g.getBBox()') && scene.includes('art = { ...art, box: whole };') && scene.includes('lay(patchMaterial, [spot.at[0], spot.at[1] + deep * .4], spot.width, deep);'), 'Boards grow to what is drawn on them; a drift lies at the foot of each bank, so no straight edge shows');
  // The title's letters on the sky (no board since 12/14), set each frame from the square, clouds right of it
  // (no string of stars since 12/14); the string of bulbs and pennants hung in three dimensions from a booth's post to the house's lantern.
  assert.ok(entry.includes('offs.push(world.onFrame(hangSign));') && !entry.includes('world.project([x - SIGN.width / 2') && entry.includes("signAt = 'corner'") && !plaza.includes('export function signBoard') && layout.includes('export const SIGN = backdrop(') && layout.includes('export const CLOUDS = [backdrop(') && scene.includes('function hang(from, to,') && scene.includes('new THREE.TubeGeometry(curve,') && advent.includes('world.hang?.(PENNANT_FROM,') && !plaza.includes('export const PENNANTS'), 'The title sits on the sky by the start of the stars; the bulbs and pennants hang on a real cord, tied at both ends');
  // The machine runs deep (its side shows), turned nearly square to the visitor, the chalkboard turned with it; the elves
  // have both arms, the sleeves in their own tunic's colour; the Advent House's roof ends in snow, its eave no longer.
  const craftDepth = Number(/depth: ([\d.]+), item:/.exec(craft)?.[1]), layoutDepth = Number(/export const MACHINE_DEPTH = ([\d.]+);/.exec(layout)?.[1]);
  // 2026-11-27 (later): on any screen the whole picture shows top to bottom (the title's sign too), and the square runs on
  // past its edges for a wide screen and the turn to the house; the hills' firs stand in snow; the chalkboard in the
  // title's letters.
  assert.ok(layout.includes('export const WINGS') && layout.includes("{ look: 'cocoa',") && plaza.includes("cocoa: { roof: 'gable',") && !/LEFT_TOWN = \{[^\n]*\n[^\n]*pine\(/.test(plaza) && scene.includes("context.font = `700 ${size}px StorySign,") && scene.includes('const end = stall.turn > 0 ? -1 : 1;'), 'Wide screens and the turn to the house see more of the square, never its edge; the chalkboard in the title\'s letters');
  // 2026-11-27 (later): four upright coloring pages, each a little scene (data/coloring-pages.js), each part's edge drawn
  // with it; every thing from the machine a new sheet, kept as a work of its own in a list; a shelf of works (two by the
  // elves) opening the album of every work here, to go on with one, let one go (asked twice) or begin a new sheet.
  const pages = await read('js/data/coloring-pages.js'), works = await read('js/services/vending-works.js');
  assert.ok(['snowman:', 'gingerbread:', 'tree:', 'stocking:'].every(page => pages.includes(page)) && studio.includes("import { PAGES } from '../../../js/data/coloring-pages.js';") && studio.includes('className="studio-part"') && studio.includes('keepWork(works, work)') && studio.includes('if (!item || (!base.key && !touched(next))) return;') && works.includes("WORKS_KEY = 'holy-merry:vending:works:v2'") && studio.includes('{VENDING.myWorks}') && studio.includes('if (asked !== work.key) { setAsked(work.key); return; }') && studio.includes('draw={albumSpread}') && studio.includes('lang="en">{VENDING.album}') && !coloring.includes('innerHTML'), 'Pages with scenes; a new sheet each time, many works kept; 我的作品 (the newest work in a frame) opens the album');
  // The desk's tools as paper things (tokens, an eraser, a wax seal, a door sign), swatch cards pegged on a string, the
  // stickers on a sheet; on the wall paper snowflakes, a corkboard and an elf.
  const shopArt = await read('js/components/vending-workshop-art.js');
  assert.ok(['export const token', 'export function eraser', 'export function seal', 'export function doorSign', 'export function peg', 'export function stickerSheet', 'export function paperFlake', 'export function corkboard'].every(part => shopArt.includes(part)) && studio.includes('UNDO = token(1)') && studio.includes('draw={doorSign}') && studio.includes('draw={wall}'), 'Paper-cut tools on the workshop\'s wall and table');
  assert.ok(craftDepth === layoutDepth && craftDepth > .6 && craft.includes('layer(crest, body,') && layout.includes('{ turn: MACHINE.turn }') && square.includes('function sleeve(') && square.includes('export const arm = (thing, tunic = TUNIC)') && art.includes('rounds over the rear edge in lumps') && advent.includes('const rim = sheet(DEEP + .1,'), 'A deep machine, the board turned with it, elves with two arms, a roof that ends in snow');
  // The Advent House is layered paper, its front flat and its right side and roof pieces of their own (no picture bent by
  // CSS 3D); the house stands in the square and the view goes up to it.
  const perspective = await read('js/services/perspective.js');
  assert.ok(art.includes('export const DEPTH = [') && ['export function wall(P)', 'export function soffit(P)', 'export function edge(P)', 'export function back(P)', 'export function front(P)', 'export function roofTop(g)'].every(part => art.includes(part)) && art.includes('export function drawerFace(P, cell)') && art.includes('drawers()') && !/perspective\(|rotateY|camera\(/.test(art) && !perspective.includes('export function swing'), 'The house: a flat front in two sheets, its right wall, the underside of its eave, its edge and its roof as pieces of their own, nothing bent into perspective');
  assert.ok(advent.includes('face(back, BOX, { w: 0 });') && advent.includes('face(front, BOX, { w: 58 });') && advent.includes('side.rotation.y = Math.PI / 2;') && advent.includes('world.scene.add(house)') && advent.includes('cut({ box: ROOF_BOX, draw: roofTop }') && !advent.includes('cal-zoom'), 'No second house flies to the middle: the one house stands in the square with its right wall and the two slopes of its roof, and the view goes up to it');
  // Seen whole, as the other pages are: no turning round by dragging or the arrow keys, nothing following the pointer; on a
  // phone the same picture, as wide as the screen. The machine or the house is looked at closer: the view turns and draws in.
  const view = await read('js/services/market-view.js');
  assert.ok(['export function walkAt(', 'export function lens('].every(part => view.includes(part)) && !scene.includes('turnRange(') && !scene.includes("'ArrowLeft'") && !/sway/i.test(scene) && css.includes('.vending { --street: calc(100vw / 1.25); height: var(--street); }') && !html.includes('<div class="vending-scene" aria-hidden="true">'), 'The square is seen whole, never turned, never following the pointer; a phone sees the same picture');
  assert.ok(scene.includes('walkAt(trip.from, trip.to ?? home(), u, { back: trip.back })') && scene.includes('zoom = [camera.fov, fov / DEG];') && scene.includes('seen = Math.max(H * .4, bottom - top)') && !css.includes('market-veil'), 'Closer to the house or the machine by turning and drawing in, the square left as it is');
  assert.ok(machine.includes('world.scene.add(rig)') && machine.includes('rig.scale.setScalar(scale)') && machine.includes('const offFrame = world.onFrame(layout);') && machine.includes('ground.receiveShadow = true') && !machine.includes('place.panel') && entry.includes('mountMachine(stage, { world, place: MACHINE,') && !entry.includes('world.ground(') && !machine.includes('new THREE.WebGLRenderer'), 'The machine stands in the square\'s own scene, its lavender shadow on the snow; one renderer for all');
  assert.ok(scene.includes("from '../services/market-layout.js'") && ['export function footprint(', 'export function overlaps(', 'export function clearance('].every(part => layout.includes(part)) && scene.includes('const shadow = (at, width, depth, turn = 0) =>') && ['export const ELVES', 'export const STALLS', 'export const TOWN', 'export const PENNANT_FROM'].every(part => layout.includes(part)), 'Laid out where things would stand (and tested so), every foot with its shadow');
  // Once the loader has gone the lights come on one by one (no glide in: the page is simply there).
  assert.ok(scene.includes("on(window, 'site-loader:done', light);") && scene.includes("(glow.last ? 1.7 : Math.min(i * .045, 1.2))") && scene.includes('const LENS = { span: FRAME.fov, low: FRAME_TALL, high: 64 * DEG }') && !scene.includes('glide'), 'The lights come on one by one once the page shows');
  assert.ok(entry.includes('function up() {') && entry.includes('function away() {') && entry.includes("lift.setAttribute('aria-label', VENDING.near)") && entry.includes('stage.inert = true;') && advent.includes("if (near || leaving || world.mode !== 'street') return;") && advent.includes('const UNIT = PLACE.height / 1612'), 'The machine and the house are each walked up to before they are worked; the house is cabinet-sized');
  assert.ok(world.includes("glowFill(g, '#ffd98a', .55)") && art.includes("glowFill(P.g, '#ffd98a', .5)") && square.includes("glowFill(g, '#ffd98a', .5)"), 'Lights glow softly, with no edge');
  assert.ok(!/pointermove[^\n]*(translate|--tilt)/.test(entry) && entry.includes("world.host.classList.toggle('is-pointing-machine'") && !css.includes('--tilt-x') && scene.includes('renderer.initTexture(map)') && scene.includes("function wake() { if (!ticking && !disposed && !held) ticking = requestAnimationFrame(tick); }"), 'The page itself never tilts with the pointer (only the scene\'s own camera shifts); the square draws only when something moves (and not at all while the workshop covers it), its pictures already on the graphics card');
  assert.ok(advent.includes('if (out) { push(out); later(still.matches ? 0 : 380, go); } else go();') && advent.includes("on(button, 'click', () => { sound?.play('pick'); show(day, button); });") && advent.includes('pivot.rotation.y = sideOf * 104 * DEG * out;') && advent.includes('const step = () => { if (out) {') && advent.includes("world.onTap(event => {"), 'One drawer out at a time, its little thing opens the card, the 24th opens two doors, and Esc, ✕ or a touch beside the house goes back a step at a time');
  // Its title in the coloured paper letters of the daytime pages; three elves shop on at the stalls (a sip of cocoa and
  // its steam, a reach for a bauble, presents carried across on stepping legs), standing still under reduced motion.
  assert.ok(entry.includes("mountTitleArt(page.querySelector('#vending-title'), 'christmas-market');") && ['piece(arm(\'cup\')', 'piece(arm(\'bauble\', ', "elf({ load: 'gifts'", 'piece(LEG,', 'piece(PUFF,'].every(part => scene.includes(part)) && scene.includes('if (visible) steps.forEach(step => step(clock));') && scene.includes('steps.forEach(step => step(6.4));'), 'A coloured title; three elves shopping in a loop, still under reduced motion');
  const moves = css.slice(css.indexOf('@media (prefers-reduced-motion: no-preference) {'));
  assert.ok(['cal-note-in .45s', 'market-lean .45s', 'market-snowfall 13s', 'machine-twinkle 4.6s', 'tag-sway 2.6s'].every(move => moves.indexOf(move) > 0 && moves.indexOf(move) < moves.indexOf('\n}\n')) && scene.includes('if (!motion.matches) {\n      glows.forEach((glow, i) =>') && advent.includes('world.onFrame(() => { if (still.matches) return;') && scene.includes('if (motion.matches) { eye.set(...target.eye);'), 'Everything moves only without reduced motion');
  assert.ok(paper.includes("['.cal-note', 'letter'],") && paper.includes("['.color-tool:not(.is-thing), .cal-back, .cal-inside, .vending-picker button', 'pale'],") && paper.includes("['.shop-title, .shop-shelf', 'wood'],") && loader.includes("vending: () => Boolean(document.querySelector('#vending-stage')) && loading('#vending-stage'),"), 'The same paper as Santa\'s page; the loader waits for the machine');
  const words = await read('js/data/vending.js');
  assert.ok(!/替身|[NKHEO]\.[」）]|\b[NKHEO]\.\s/.test(words), 'Nothing on this page gives away the story on Santa\'s page');
});
await test('畫室 React 版（12/8）：先點一塊圈起來（紅色虛線慢慢跑）再挑蠟筆，或先拿蠟筆直接塗；桌機兩側各自排在畫紙高度正中間，貼紙紙卡在右邊中間', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [studio, bridge, page, entry, css, pages, markup] = await Promise.all(['src/components/Studio/Studio.jsx', 'src/components/Studio/mountStudio.jsx', 'src/pages/Vending.jsx', 'js/vending.js', 'css/vending-studio.css', 'src/pages/pages.json', 'src/pages/markup/vending.html'].map(read));
  // The market hands the page's React studio in and opens it as it did the old workshop.
  assert.ok(page.includes("market.mount({ studio: mountStudio })") && entry.includes('export function mount({ studio } = {})') && entry.includes("workshop = studio(shop.querySelector('.shop-work'), { sound, onBack: leaveShop });") && bridge.includes('flushSync(() => root.render(') && ['open:', 'close:', 'focus:', 'destroy:'].every(key => bridge.includes(key)) && JSON.parse(pages).vending.css.includes('css/vending-studio.css') && !markup.includes('shop-room'), 'The market mounts the React studio through mountStudio and opens, closes and focuses it');
  // Ring first, then a crayon; or a crayon first, and every tap colours; the same part tapped again lets go; the crayon
  // tapped again goes back; a tap on nothing lets the ring go; Esc puts down what is held.
  assert.ok(studio.includes('if (picked === i) { setPicked(null); setNote(VENDING.unringed); return; }') && studio.includes('if (held != null) { setPicked(i); paint(i, held);') && studio.includes('if (held === i) { setHeld(null); setNote(VENDING.putBack);') && studio.includes('paint(picked, i);') && studio.includes("event.target.closest('.studio-part, .color-sticker, button, .shop-album, .shop-card')") && studio.includes("if (event.key !== 'Escape') return;"), 'Ring then crayon, or crayon then tap; tapped again, each lets go');
  assert.ok(studio.includes('<Ring id={id.current} shapes={shapes} index={picked} kind="pick" />') && studio.includes('const d = shapes.parts[index], over = shapes.parts.slice(index + 1)') && css.includes('.pick-ants { animation: ants 1.1s linear infinite; }') && css.indexOf('.pick-ants { animation') > css.indexOf('@media (prefers-reduced-motion: no-preference)'), 'The ring follows what shows of the part (cut by what lies over it) and runs round only without reduced motion');
  // Desktop: crayons and swatch cards, tools and stickers, each side kept together in the middle of the sheet's height.
  assert.ok(css.includes('". paper ." minmax(0, 1fr) "crayons paper tools" auto "presets paper stickers" auto ". paper ." minmax(0, 1fr)') && css.includes('[data-panel="stickers"] { grid-area: stickers; align-self: start;') && css.includes('.studio-tools { position: relative; display: grid; grid-area: tools; align-self: end;') && css.includes('.studio-tray { display: block; position: absolute; inset: 0;'), 'Both sides sit in the middle of the sheet\'s height; the sticker sheet under the tools, not in the corner');
  assert.ok(!/font-size:\s*[\d.]+(px|rem|em)/.test(css) && !studio.includes('innerHTML'), 'Only the site\'s three type sizes; no innerHTML');
});
await test('PWA（12/9）：可以加到主畫面、斷網也打得開看過的頁面；音樂與 Firestore 不進快取、舊 .html 網址交給伺服器轉址', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  // (realFs: index.html as it is, the Vite entry, not the home page the older tests read under that name)
  const [config, register, main, hosting] = await Promise.all(['vite.config.js', 'src/pwa.js', 'src/main.jsx', 'firebase.final.json'].map(read)), html = await realFs.readFile(path.join(project, 'index.html'), 'utf8');
  assert.ok(config.includes("import { VitePWA } from 'vite-plugin-pwa';") && config.includes("display: 'standalone'") && config.includes("purpose: 'maskable'") && config.includes("navigateFallback: '/index.html'") && config.includes('/\\.[a-z0-9]+$/i') && config.includes('/\\.(mp3|m4a|ogg|wav)$/i.test(url.pathname), handler: \'NetworkOnly\'') && !/firestore\.googleapis|identitytoolkit/.test(config), 'A standalone app with a maskable icon; any address opens the app, but no file\'s; the music and Firebase\'s requests are never kept');
  // Each matcher is copied into sw.js as text: it may use nothing defined around it.
  const matchers = [...config.matchAll(/urlPattern: (\([^)]*\) => [^\n]*?), handler/g)].map(match => match[1]);
  assert.ok(matchers.length >= 5 && matchers.every(text => !/\b(same|pattern)\(|\bpattern\./.test(text)), 'Every runtime matcher stands on its own');
  for (const name of ['icon-192.png', 'icon-512.png', 'maskable-512.png', 'apple-touch-icon.png']) await fs.access(path.join(project, 'public/icons', name));
  assert.ok(register.includes('import.meta.env.PROD') && register.includes("new Workbox('/sw.js'") && !register.includes('location.reload') && main.includes('registerApp();') && html.includes('<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">'), 'Registered in a build only, never reloading the page in use; an iPhone has its own icon');
  const headers = JSON.parse(hosting).hosting.headers;
  assert.ok(['/sw.js', '/manifest.webmanifest'].every(source => headers.some(rule => rule.source === source && rule.headers.some(h => h.value === 'no-cache'))), 'The worker and the manifest are always asked for afresh');
});
await test('手機底部分頁列（12/9）：直拿時六頁全放（英文、紙雕小圖），目前頁浮起並夾紅書籤；畫室、Santa 屋內與打字時收起；頁面高度扣掉它', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [bar, style, app, header, shared] = await Promise.all(['src/components/TabBar/TabBar.jsx', 'src/components/TabBar/TabBar.module.css', 'src/App.jsx', 'src/components/SiteHeader/SiteHeader.module.css', 'css/shared.css'].map(read));
  assert.ok(app.includes('<TabBar />') && bar.includes("import { PAGES } from '../SiteHeader/pages.js';") && bar.includes('draw={ICONS[name]}') && bar.includes('lang="en">{name}') && bar.includes('layoutId="tabbar-mark"') && bar.includes("aria-current={on ? 'page' : undefined}"), 'The six pages with their pictures and English names; the bookmark slides between them');
  assert.ok(bar.includes(`'.vending[data-mode="workshop"], #cabin-stage[data-view]:not([data-view="outside"])'`) && bar.includes("document.addEventListener('focusin', focus)") && bar.includes('inert={hidden || undefined}') && bar.includes("if (here === '/admin') return null;"), 'Away in the workshop, inside Santa\'s house and while typing; not on the admin page');
  assert.ok(style.includes('.bar { display: none; }') && style.includes('@media (max-width: 700px) and (orientation: portrait)') && header.includes('.header .toggle.toggle { display: none; }') && shared.includes('body[data-tabbar="away"] { --tabbar: 0px; }') && shared.includes('bottom: calc(.25rem + var(--tabbar))'), 'Upright phones only, in place of the menu button; the music button sits above it');
  for (const [name, count] of [['css/home.css', 4], ['css/santa.css', 2], ['css/vending.css', 2], ['css/vending-studio.css', 1], ['css/wish.css', 2], ['css/game-hero.css', 1], ['css/intro.css', 3]]) assert.ok(((await read(name)).match(/100svh - var\(--tabbar, 0px\)/g) ?? []).length >= count, `${name}: the page's height leaves the bar's room`);
});
await test('Vending 手機直拿（12/9）：販賣機與降臨曆兩段，手指拖曳轉動、放開自動鎖定（過一半或快速甩就換），寫著目的地的紙牌，進場偷看一眼；電腦版不能拖', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [scene, entry, css] = await Promise.all(['js/components/vending-scene.js', 'js/vending.js', 'css/vending.css'].map(read));
  assert.ok(scene.includes('const STOPS = [[LAMP_AT, MACHINE_AT, EASEL_AT], [HOUSE_AT]]') && scene.includes("if (event.pointerType !== 'touch' || !upright()") && scene.includes('Math.abs(speed) > FLICK ? (speed < 0 ? 1 : 0) : at >= .5 ? 1 : 0') && scene.includes('if (Math.abs(dx) < Math.abs(dy) * 1.2) { drag = null; return; }'), 'Two stops; a finger (never a mouse) drags sideways, an up-and-down drag scrolls; let go, it settles by half-way or a flick');
  // 12/10: no peek on opening (it never reached the house); the tags became small wooden arrows without words (the Games
  // page's signpost made small, docs/VENDING-DESIGN.md); the lever's pull is its own in an app's browser (LINE); the thing
  // taken off the stage flies to the workshop's sheet as a paper card.
  const machine = await read('js/components/vending-machine.js');
  assert.ok(scene.includes('function blurWhileDragging(on)') && !scene.includes('peek() {') && entry.includes('world.draggable = () => !atMachine && shop.hidden') && entry.includes("name.className = 'market-turn-name'") && (await read('js/data/vending.js')).includes("turnRightName: '降臨曆'") && entry.includes('paperLayer(art, TURN_ARROW_BOX, \'\', turnArrow,') && css.includes('.vending-scene { touch-action: pan-y; }'), 'Drawn at 1× while dragged; wooden arrows over a slip naming where they go (12/14); the page still scrolls');
  assert.ok(machine.includes("document.addEventListener('touchmove', event => { if (grip && event.cancelable) event.preventDefault(); }, { passive: false") && css.includes('html:has(body.vending-page), body.vending-page { overscroll-behavior-y: none; }') && entry.includes("tag.dataset.side = 'left'"), 'The lever pulls only the lever; the hint tag stays on the screen');
  // 12/17: into the workshop and back through a paper curtain with the thing taken off the machine going along it (the
  // gingerbread man walks, the others hop), no card flying over the square; the studio's table show waits for it to lift.
  const walking = await read('js/components/vending-walk.js'), studioJsx = await read('src/components/Studio/Studio.jsx');
  assert.ok(entry.includes("walk.show(VENDING.walkIn, 'in', id)") && entry.includes("walk.show(VENDING.walkOut, 'out', workshop.item)") && entry.includes('walk.lift({ onLift: () => workshop.arrive() })') && !entry.includes('function fly(') && !css.includes('.shop-flight')
    && ['snowman', 'tree', 'stocking'].every(id => walking.includes(`function ${id}(g)`)) && !walking.includes('innerHTML') && ['hop-snowman', 'hop-tree', 'hop-stocking', 'walk-stride'].every(move => css.includes(`@keyframes ${move}`))
    && css.startsWith('@media (prefers-reduced-motion: no-preference) {', css.lastIndexOf('@media', css.indexOf('.shop-walk.is-on .shop-walk-leg {'))) && entry.includes('if (motion.matches) { putUp(true); workshop.focus(); return; }')
    && studioJsx.includes('arrive: arriveNow') && studioJsx.includes('className="studio-set"'), 'A paper curtain with the item walking or hopping covers the way in and out; one sheet only; the finished card has the four sheets beside it on a wide screen');
});
await test('Santa 12/25 是聖誕季的收尾日：加入是見習、四件收尾工作、留下是簽明年的夜班；不再說平安夜前收到或明天早上出發', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const components = (await fs.readdir(path.join(project, 'js/components'))).filter(name => name.startsWith('cabin-') && !name.startsWith('cabin-advent')).map(name => `js/components/${name}`);
  const data = (await fs.readdir(path.join(project, 'js/data'))).filter(name => name.startsWith('cabin-') && !['cabin-advent.js', 'cabin-cuts.js', 'cabin-glyphs.js'].includes(name)).map(name => `js/data/${name}`);
  const words = (await Promise.all(['js/santa.js', ...components, ...data].map(read))).join('');
  for (const old of ['明天早上', '平安夜前收到', '平安夜就會', '12/25 早班', '簽上早班']) assert.ok(!words.includes(old), `Christmas Eve is over and nobody flies today: no "${old}"`);
  const { NEXT_SEASON, REGISTER, JOBS } = await import(pathToFileURL(path.join(project, 'js/data/cabin-secret.js')).href);
  const { STAY, ENDINGS, POSTCARD } = await import(pathToFileURL(path.join(project, 'js/data/cabin-finale.js')).href);
  const { SLEIGH } = await import(pathToFileURL(path.join(project, 'js/data/cabin-jobs.js')).href);
  assert.ok(REGISTER.welcome('J').includes('見習') && REGISTER.jobs.includes('收尾'), 'Signing the register starts a learner on Christmas Day\'s closing jobs');
  assert.ok(NEXT_SEASON.date === `${REGISTER.year + 1} 年聖誕季` && STAY.sign.includes('明年') && STAY.sure.includes('下一個聖誕季'), 'Staying on is signing next season\'s night shift, not flying today');
  assert.ok(JOBS.hay[0] === '整理雪橇' && SLEIGH.rule.includes('備用禮物') && SLEIGH.rule.includes('最上面'), 'The sleigh is put away with the spare presents, the first stop on top for next time');
  assert.ok(ENDINGS.C.lines.join('').includes('下一個聖誕節') && POSTCARD.lines.C.join('').includes('下一個聖誕節'), 'Ending C looks to next Christmas');
  const [art, css, secret] = await Promise.all(['js/components/cabin-ending-art.js', 'css/santa.css', 'js/components/cabin-secret.js'].map(read));
  assert.ok(!art.includes('c-flight') && !css.includes('@keyframes c-fly') && css.includes('.c-sun { translate: 0 95%;') && art.includes("'c-hat'") && art.includes('{ rider: false, sacks: true }'), 'Staying on: the sun goes down, the sleigh rests loaded till next Christmas Eve, a new red hat by your tag');
  assert.ok(secret.includes('if (REGISTER.year - year < 5) {'), 'Your own row in the register is stamped as a learner too');
});
await test('販賣機頁的 3D 模型：九個壓縮後的網頁版與雜湊表相符、大小在上限內、用 meshopt 壓縮與 WebP 貼圖；原檔只留在本機', async () => {
  const names = ['vending-machine', ...['stocking', 'tree', 'gingerbread', 'snowman'].flatMap(name => [`vending-${name}`, `vending-${name}-button`])];
  for (const name of names) {
    const bytes = await fs.readFile(path.join(project, `assets/models/${name}-web.glb`)), meta = JSON.parse(await fs.readFile(path.join(project, `assets/models/${name}-web.json`), 'utf8'));
    // 2026-11-23 為了清楚（使用者嫌商品和按鈕糊）放寬：機器 4096 顏色貼圖、商品 2048、按鈕 1024。
    const limit = name === 'vending-machine' ? 2e6 : name.endsWith('-button') ? .6e6 : 1.3e6, data = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)).trim());
    assert.equal(meta.sha256, createHash('sha256').update(bytes).digest('hex'), `${name}-web.glb is the one scripts/build-vending-models.mjs wrote`);
    assert.ok(meta.bytes === bytes.length && bytes.length < limit && /^[0-9a-f]{64}$/.test(meta.sourceSha256) && meta.source === `assets/models/source/${name}.glb`, `${name}: light enough for the web (${(bytes.length / 1e6).toFixed(2)} MB), its original recorded`);
    assert.ok(data.extensionsUsed?.includes('EXT_meshopt_compression') && data.images?.every(image => image.mimeType === 'image/webp'), `${name}: meshopt-compressed, WebP textures`);
  }
  const ignore = await fs.readFile(path.join(project, '.gitignore'), 'utf8');
  assert.ok(ignore.includes('assets/models/source/'), 'The 27 MB originals stay on this computer, out of version control');
});
await test('Santa 口袋：撿起、檢查、拖到要用的地方；用錯會彈回、用對才算用掉', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [bagUi, inspectUi, play, paper, css] = await Promise.all(['js/components/cabin-bag.js', 'js/components/cabin-inspect.js', 'js/components/cabin-play.js', 'js/components/cabin-paper.js', 'css/santa.css'].map(read));
  const { ITEMS, ITEM_IDS } = await import(pathToFileURL(path.join(project, 'js/services/cabin-bag.js')).href);
  const { ITEM_TEXT, BAG } = await import(pathToFileURL(path.join(project, 'js/data/cabin-items.js')).href);
  const { ITEM_ART } = await import(pathToFileURL(path.join(project, 'js/components/cabin-items.js')).href);
  // Every thing has a kind, paper art, a name, a close look and another side.
  assert.deepEqual(Object.keys(ITEM_TEXT), ITEM_IDS); assert.deepEqual(Object.keys(ITEM_ART), ITEM_IDS);
  for (const id of ITEM_IDS) assert.ok(['tool', 'spent', 'fitted'].includes(ITEMS[id]) && ITEM_TEXT[id].name && ITEM_TEXT[id].look && ITEM_TEXT[id].back, id);
  assert.ok(BAG.wrong && BAG.tip && BAG.picked('x').includes('x'), 'The pocket says what happened');
  // Words go in as text; a place that does not take a thing shakes it off and costs nothing (spend only after accepts).
  assert.ok(![bagUi, inspectUi].some(code => code.includes('innerHTML')), 'Words only through textContent');
  assert.ok(/if \(verdict !== true\) \{[^}]*shake\(node\)/.test(bagUi) && bagUi.indexOf('const kind = spend(bag, id)') > bagUi.indexOf('if (verdict !== true)'), 'Only a use that works spends it');
  assert.ok(bagUi.includes("on(stage, 'click', event => { const node = picked && placeOf(event.target);") && bagUi.includes("on(item, 'pointerdown'") && css.includes('.bag-item { position: relative; display: block; width: 54px; height: 58px; padding: 0; border: 0; background: transparent no-repeat 0 0 / 100% 100%; cursor: grab; touch-action: none;'), 'Dragged by mouse or touch, or tapped and then the place tapped');
  assert.ok(inspectUi.includes("if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); shut(); }"), 'Esc puts the card away without leaving the room');
  // Mounted with the clue book; a closed game's places are forgotten.
  assert.ok(play.includes('const bag = mountBag(stage, { progress, save, sound, say: text => say(text) });') && play.includes('bag.clear(); layer.replaceChildren(caption);') && play.includes('bag.destroy();'), 'The pocket lives with the yard, and forgets a game\'s places when it closes');
  // Cut from the same paper; only transform and opacity move, and not at all with reduced motion.
  assert.ok(paper.includes("['.inspect-card', 'frame']") && paper.includes('frame(paper, width, height, seed)') && paper.includes('.bag-item, .bag-look, .inspect-flip') && paper.includes('.bag-item[aria-pressed="true"]'), 'Slots and the inspect card are paper');
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce) { .bag-pocket.is-new, .bag-finger, .bag-ghost.is-fitted, .inspect-card { animation: none; }'), 'Reduced motion stills the pocket');
  assert.ok(!/\.(?:bag|inspect)-[\w-]+[^{]*\{[^}]*font-size: (?!var\()/.test(css), 'Pocket and card use the site\'s font sizes');
});
await test('Santa 第一章：院子裡先看到缺了什麼，再找到補上它的東西（地衣、鑰匙、把手、火柴）', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [play, feed, snowman, pulley, css] = await Promise.all(['js/components/cabin-play.js', 'js/components/cabin-feed.js', 'js/components/cabin-snowman.js', 'js/components/cabin-pulley.js', 'css/santa.css'].map(read));
  const { ITEMS } = await import(pathToFileURL(path.join(project, 'js/services/cabin-bag.js')).href);
  const { YARD, goal } = await import(pathToFileURL(path.join(project, 'js/services/cabin-story.js')).href);
  const { NOTEBOOK, GOALS } = await import(pathToFileURL(path.join(project, 'js/data/cabin-clues.js')).href);
  assert.deepEqual(YARD, ['lichen', 'key', 'handle', 'matches']); assert.ok(YARD.every(id => ITEMS[id]), 'Four things from the yard, each a pocket item');
  assert.equal(goal({ story: { opened: false, left: false, seen: [] }, volunteer: { mark: '', tasks: [] }, finale: { endings: [] }, bag: { held: [], used: [] } }), 'yard', 'The hints start in the yard');
  // Each is found where something else shows the way, and only by tapping (nothing is picked up by itself).
  assert.ok(play.includes("bag.give('lichen', from)") && play.includes('別忘了餵麋鹿。上次輪到你時，牠可是等了好久！'), 'The mailbox parcel: the care note and the lichen');
  assert.ok(feed.includes("bag.target(trough, { accepts: id => id === 'lichen'") && feed.indexOf("if (!fed())") < feed.indexOf("bag.give('key'") && feed.includes('cabin.reindeerStep(true)'), 'Lichen in the trough; he steps aside; the key only once he has eaten, and only when the hay is brushed');
  assert.ok(snowman.includes("bag.give('handle', from)") && snowman.includes("cabin.repaint('snow-pile', { dug: true })"), 'The handle in the snowman\'s drift');
  assert.ok(pulley.includes('function stuck()') && pulley.includes("clue('repair-tag')") && pulley.includes("if (!bag.give('matches', {") && pulley.includes("cabin.drawer('barn', { open })") && pulley.indexOf('const fitted = () =>') < pulley.indexOf('crank.hidden = !ready'), 'The winch will not turn without its crank; the matches in the drawer behind the bale, a real drawer that slides out of the barn wall');
  for (const id of ['care-note', 'repair-tag', 'barn-note', 'care-log']) assert.ok(NOTEBOOK[id], `${id} goes in the clue book`);
  assert.equal(GOALS.yard.hints.length, 3, 'Three hints, plainer each time');
  // Coming back, the yard is as it was left; on a phone the pocket sits above the wardrobe and the basket.
  assert.ok(play.includes("cabin.reindeerStep(true, true)") && play.includes("cabin.fitCrank(gone('handle'))") && play.includes("cabin.repaint('snow-pile', { dug: true })"), 'Restored as left');
  assert.ok(css.includes('.cabin-play[data-game="snowman"] ~ .cabin-bag { bottom: calc(38% + 1.1rem); }') && css.includes('.cabin-play[data-game="reindeer"] ~ .cabin-bag'), 'The pocket keeps clear of the trays on a phone');
  assert.ok(![play, feed, snowman, pulley].some(code => code.includes('innerHTML')), 'Words only through textContent');
});
await test('Santa 第三章：一進工作室沒有「替身」字樣；聖誕老人回來翻開守則；舊紀錄簿開啟與理解分開', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [secret, play] = await Promise.all(['js/components/cabin-secret.js', 'js/components/cabin-play.js'].map(read));
  const { NOTES, DUTY, REGISTER, LOG, LOG_FILES, RULES } = await import(pathToFileURL(path.join(project, 'js/data/cabin-secret.js')).href), { RECORD, CORD } = await import(pathToFileURL(path.join(project, 'js/data/cabin-finale.js')).href);
  // Everything the room shows before Santa has told you: the things' names, the notes, the duty rules, the register's page,
  // the log, the old record (read early) and its lock.
  const labels = [...secret.matchAll(/\[(?:'secret-[a-z]+'|'secret-desk'), [^\]]*\]?,? ?(?:undefined, )?'([^']+)'\]/g)].map(([, name]) => name);
  const { TALK, RETURN } = await import(pathToFileURL(path.join(project, 'js/data/cabin-talk.js')).href);
  const { GOALS: goals } = await import(pathToFileURL(path.join(project, 'js/data/cabin-clues.js')).href);
  assert.ok(Object.keys(goals).filter(id => id !== 'secret').every(id => TALK.now[id]?.length === 2) && !TALK.now.secret, 'Santa has two lines for every goal; the secret itself he tells as a scene');
  const early = [...labels, TALK.hello.guest, TALK.place.guest, TALK.where, TALK.book, TALK.again, ...['yard', 'room', 'bookcase', 'log'].flatMap(id => TALK.now[id]), NOTES.tags, NOTES.hats, NOTES.hatInside, NOTES.hatLook, NOTES.stamps, NOTES.pin, NOTES.rack, NOTES.polaroid, NOTES.known, NOTES.coming, DUTY.title, ...DUTY.lines, DUTY.margin, DUTY.stuck, REGISTER.title, REGISTER.season, REGISTER.blank, LOG.title, LOG.how, ...LOG_FILES.flatMap(([, name, lines]) => [name, ...lines.map(([text]) => text)]), LOG.missing(''), REGISTER.learner, CORD.title, CORD.locked, RECORD.title, ...RECORD.entry, ...RECORD.since, RECORD.pencil, ...RECORD.card, RECORD.surface];
  assert.ok(labels.length >= 7, 'Every thing in the room has a name'); assert.ok(!early.join('').includes('替身'), 'Nothing in the room says "substitute" until Santa has told you');
  assert.ok(RULES.title.includes('替身') && secret.includes("if (!story.told) element('p', 'secret-note', page, DUTY.stuck);"), 'The rules for substitutes are on the booklet\'s stuck pages, opened by Santa');
  assert.ok(play.includes('story.told = true; save();') && play.includes('if (progress.finale.unlocked && !progress.finale.twist) lines.push(RETURN.record);') && RETURN.record[0].includes('再讀一次'), 'Santa tells you once; having opened the old record early, you are told to read it again');
  assert.ok(secret.includes("classList.toggle('is-glinting', finale.unlocked && !finale.twist && story.told)") && CORD.known.includes('你已經知道了'), 'Its corner catches the light to be read again; the lemon slip knows you know the year already');
});
await test('Santa 第四章：四件替身工作各有真的操作（餵食表、雪橇反序、分信回一封、雪地的齒輪），紙條放進口袋烘在石板上', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [feed, sleigh, pulley, wheel, desk, secret, hearth, play, paint] = await Promise.all(['js/components/cabin-feed.js', 'js/components/cabin-sleigh.js', 'js/components/cabin-pulley.js', 'js/components/cabin-wheel.js', 'js/components/cabin-desk.js', 'js/components/cabin-secret.js', 'js/components/cabin-hearth.js', 'js/components/cabin-play.js', 'js/components/cabin-paint.js'].map(read));
  const { FEED_TABLE, FEED_ORDER, ROUTE, TASKS } = await import(pathToFileURL(path.join(project, 'js/services/cabin-story.js')).href);
  const { FEED, SLEIGH } = await import(pathToFileURL(path.join(project, 'js/data/cabin-jobs.js')).href), { JOBS } = await import(pathToFileURL(path.join(project, 'js/data/cabin-secret.js')).href), { NOTEBOOK } = await import(pathToFileURL(path.join(project, 'js/data/cabin-clues.js')).href), { DESK_LETTERS } = await import(pathToFileURL(path.join(project, 'js/data/cabin-letters.js')).href);
  // The feeding table is pinned up out of order; the order is the clock's.
  assert.notDeepEqual(FEED_TABLE.map(([, food]) => food), FEED_ORDER, 'The table is not written in the order he eats');
  assert.deepEqual(FEED.lines.map(([time]) => time), FEED_TABLE.map(([time]) => time)); assert.ok(pulley.includes("clue('feed-table')") && NOTEBOOK['feed-table'], 'The table on the barn wall, read and written down');
  // The route on the desk, the sleigh loaded the other way round, the first stop on top.
  assert.ok(DESK_LETTERS.find(entry => entry.id === 'route').body.startsWith(ROUTE.join(' → ')) && desk.includes("if (current.entry.id === 'route') clue('route');"), 'The route note gives the stops in order, and goes in the clue book');
  assert.ok(sleigh.includes('if (!loadedRight(stack)) return;') && sleigh.includes("if ([...ROUTE].reverse()[stack.length] !== city)") && SLEIGH.rule.includes('最上面') && !Object.values(SLEIGH).join('').includes('反'), 'The sleigh\'s rule is the narrow rack, never the answer');
  assert.ok(sleigh.includes("if (!signedUp(volunteer) && !loaded()) return () => {};") && sleigh.includes('cabin.reindeerStep(true);') && sleigh.includes("cabin.sheetRect('sleigh', [.04, .35, .58, 1])"), 'The sleigh stands behind the reindeer: only a volunteer can tap it, he steps aside first, and only the part clear of him is tapped');
  assert.ok(paint.includes('sleigh: [{ loaded: true }]') && play.includes("if (progress.volunteer.tasks.includes('hay')) cabin.repaint('sleigh', { loaded: true });"), 'Loaded, the sleigh in the yard stays loaded');
  // The big gear: in the snow by the gearbox, to the pocket, into the box.
  assert.ok(wheel.includes("take(progress.bag, 'gear'); spend(progress.bag, 'gear'); save();") && wheel.includes("accepts: id => id === 'gear'") && wheel.includes('node.hidden = snow && !fitted()') && wheel.includes("'stroke-dasharray': '3 2.4'") && wheel.includes("crank.classList.toggle('is-ready', Boolean(run.done) && !mended)"), 'The big gear lies half buried by the gearbox and is brushed out with a tap (one already in the pocket still fits); each peg shows the size that fits; all meshing, the crank lights up');
  // The slip: to the pocket from the register, onto the warm stone.
  assert.ok(play.includes("bag.give('slip'") && play.includes("if (count === 2 && finale.slip === 'none') setTimeout(dropSlip, 2600);") && !secret.includes("bag.give('slip'") && hearth.includes('bag.target(stone,') && !hearth.includes('hearth-slip'), 'The blank slip drops into the pocket at the second job (not at signing) and goes onto the warm hearthstone');
  assert.deepEqual(Object.keys(JOBS), TASKS); assert.ok(JOBS.lichen[1].includes('餵食表') && JOBS.hay[1].includes('平安夜路線') && JOBS.letters[1].includes('挑一封'), 'Each job says where its puzzle is, not its answer');
  assert.ok(![feed, sleigh].some(code => code.includes('innerHTML')), 'Words only through textContent');
});
await test('Santa 弄濕的交接表：先用吸墨器吸乾、放大鏡看記號；看墨水顏色與工作記號、對照夾在旁邊的紀錄；每一格寫上去就知道對錯', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [secret, feed, desk, css] = await Promise.all(['js/components/cabin-secret.js', 'js/components/cabin-feed.js', 'js/components/cabin-desk.js', 'css/santa.css'].map(read));
  const { NIGHTS, LOG_ANSWER, LOG_GIVEN } = await import(pathToFileURL(path.join(project, 'js/services/cabin-story.js')).href);
  const { INK, COLOUR_NAMES, MARKS, DUTY, LOG, LOG_NOTES } = await import(pathToFileURL(path.join(project, 'js/data/cabin-secret.js')).href);
  const { SUBSTITUTES } = await import(pathToFileURL(path.join(project, 'js/components/cabin-art.js')).href);
  const { NOTEBOOK } = await import(pathToFileURL(path.join(project, 'js/data/cabin-clues.js')).href);
  assert.equal(INK.length, LOG_ANSWER.length); assert.equal(INK[LOG_GIVEN], 'clear');
  // Every washed-out cell is told by a note clipped beside the log: 12/21's second half in the reindeer's care log, 12/24 in
  // the barn note (blue first, green answering). Nothing is left to be ruled out.
  INK.forEach((state, i) => { if (state !== 'washed') return; const [date] = NIGHTS[Math.floor(i / 2)], who = LOG_ANSWER[i], note = NOTEBOOK[LOG_NOTES[i]]; assert.ok(note && note.text.includes(date) && (note.text.includes(`${who}.`) || note.text.includes(who === 'K' ? '藍' : '綠')), `${date} ${who}: the note beside it says so`); });
  assert.ok(INK.filter(state => state === 'mark').every((state, n, marks) => marks.length === 2) && INK.every((state, i) => state !== 'mark' || NOTEBOOK.tags.text.includes(MARKS[LOG_ANSWER[i]][1])), 'Two cells washed but for a work mark, each mark on its writer\'s name tag');
  assert.ok(DUTY.lines.length === 3 && ![...DUTY.lines, DUTY.stuck, DUTY.title].join('').includes('替身'), 'The duty rules are short, and never say who they are for');
  assert.ok(SUBSTITUTES.every(([char]) => COLOUR_NAMES[char] && NOTEBOOK.tags.text.includes(`${char} ${COLOUR_NAMES[char]}`)), 'The tags say each colour by name too');
  assert.ok(secret.includes("blot(ink, COLOURS[writer], index * 7 + 3)") && secret.includes("inked(cell, '0 0 80 44'"), 'A blot keeps its writer\'s colour; the ink is SVG');
  // Wet through until the blotter, the marks too small until the magnifier: both from the desk drawer, a slip says where.
  assert.ok(secret.includes("tool('blotter', () => story.blotted, LOG.blot, LOG.blotFrom, blotDry); tool('magnifier', () => story.magnified, LOG.lens, LOG.lensFrom, magnify);") && secret.includes("accepts: id => id === 'blotter' || id === 'magnifier'") && desk.includes("[['magnifier', '放大鏡', '黃銅框的放大鏡'], ['blotter', '吸墨器', '搖擺式吸墨器']]") && css.includes('.shift-grid.is-wet') && css.includes('.shift-grid.is-small .shift-small'), 'The blotter dries the log, the magnifier reads its marks; both are in the desk drawer');
  // Each initial checked as it goes in: the right one dries and stays; a wrong one runs away; after two, a hint if asked.
  assert.ok(secret.includes('if (LOG_ANSWER[at] !== mark) {') && secret.includes("LOG.wrong(mark)") && secret.includes('if (misses >= 2) ask.hidden = false;') && LOG.help.washed('照顧紀錄').includes('照顧紀錄') && secret.includes("learn('log');") && secret.includes("if (id === 'tags' || id === 'rules') learn(id);"), 'Each cell is checked at once; a hint for the chosen cell only when asked for; right, the log counts as read');
  assert.ok(feed.includes("clue('care-log')") && css.includes('.shift-grid.is-solved .shift-mark { animation: shift-dry'), 'The care log goes in the clue book; put right, the ink dries back a row at a time');
});
await test('Santa 紅繩小鎖：空白紙條在烘熱的石板上浮出荷莉的字，密碼是雪花球底座的年份', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [secret, hearth, globe, css] = await Promise.all(['js/components/cabin-secret.js', 'js/components/cabin-hearth.js', 'js/components/cabin-globe.js', 'css/santa.css'].map(read));
  const { LOCK } = await import(pathToFileURL(path.join(project, 'js/services/cabin-story.js')).href), { RECORD, CORD } = await import(pathToFileURL(path.join(project, 'js/data/cabin-finale.js')).href), { REGISTER } = await import(pathToFileURL(path.join(project, 'js/data/cabin-secret.js')).href);
  const { SIDE, NOTEBOOK } = await import(pathToFileURL(path.join(project, 'js/data/cabin-clues.js')).href);
  assert.ok(RECORD.entry[0].startsWith(LOCK) && globe.includes(`'H. · ${LOCK}'`) && NOTEBOOK['globe-base'].text.includes(LOCK) && NOTEBOOK['hat-2003'].text.includes(LOCK) && REGISTER.rows.some(([mark, , year]) => mark === 'H' && String(year) === LOCK), 'The code is the year on the snow globe\'s base, in the smallest hat, by H. in the register and on the old record');
  assert.ok(CORD.lemon.join('').includes('雪花球') && NOTEBOOK['lemon-note'].text.includes('雪花球') && SIDE.cord.hints.at(-1).includes(LOCK), 'The lemon writing points to the snow globe; the last hint gives the code');
  assert.ok(!secret.includes('canUntie') && secret.includes('if (!opens(dials)) return;') && secret.includes("finale.unlocked = true; save();"), 'No jobs needed for the cord; only the code opens the lock, for good');
  assert.ok(secret.includes("paperLayer(padlock, '0 0 120 130', 'lock-shackle', lockShackle, BRASS)") && css.includes('.cord-lock.is-open .lock-shackle'), 'The lock is paper SVG, its shackle a piece that springs open');
  assert.ok(hearth.includes("accepts: id => id === 'slip' ? (cabin.lit || CORD.cold)") && hearth.includes("id === 'slip' ? CORD.fire") && hearth.includes("finale.slip = 'read'; save(); clue('lemon-note');") && css.includes('@keyframes lemon-ink'), 'Laid on the hearthstone the lit fire has warmed (not in the fire, not on a cold stone), the lemon writing comes up a character at a time');
});
await test('Santa 第二章：書櫃的謎題由火光金書脊與搖椅上的英文紙條拼出（吸墨器、放大鏡留給交接表），字幕不說答案', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [hearth, desk, music, globe, books, play, scene, secret, art, inspectUi, css] = await Promise.all(['js/components/cabin-hearth.js', 'js/components/cabin-desk.js', 'js/components/cabin-musicbox.js', 'js/components/cabin-globe.js', 'js/components/cabin-books.js', 'js/components/cabin-play.js', 'js/components/cabin-scene.js', 'js/components/cabin-secret.js', 'js/components/cabin-art.js', 'js/components/cabin-inspect.js', 'css/santa.css'].map(read));
  const { NOTEBOOK, GOALS, BOOKCASE_HINTS, GIFT_HINTS } = await import(pathToFileURL(path.join(project, 'js/data/cabin-clues.js')).href), { CHAIR, BELLS, GOING } = await import(pathToFileURL(path.join(project, 'js/data/cabin-secret.js')).href), { ITEM_TEXT } = await import(pathToFileURL(path.join(project, 'js/data/cabin-items.js')).href);
  // The answer is nowhere: no letters to collect, the captions never spell it, the hints speak only of letters.
  assert.ok(!['letter-desk', 'letter-musicbox', 'letter-globe'].some(id => NOTEBOOK[id]) && !books.includes('books-found'), 'No letters hidden around the room, no tiles of found letters at the shelf');
  const captions = [hearth, desk, music, globe, play].join('').match(/say\('[^']*'\)/g) ?? [];
  assert.ok(!captions.some(line => /MORE|M、O、R、E/.test(line)), 'No caption says the answer');
  assert.deepEqual(GOALS.bookcase.hints, BOOKCASE_HINTS); assert.equal(BOOKCASE_HINTS.length, 4); assert.ok(BOOKCASE_HINTS.at(-1).includes('M、O、R、E') && !BOOKCASE_HINTS.slice(0, -1).some(hint => /金色那幾本|那一本 R/.test(hint)), 'Four hints about letters; only the last says it');
  // Each piece of furniture gives one angle, and each needs what the yard gave (or the room).
  assert.ok(hearth.includes("accepts: id => id === 'matches'") && scene.includes('if (!hearth.lit || hearth.heat > 2.5) return false') && scene.includes('Math.max(hearth.lit ? 1 : 0') && hearth.includes("clue('letter-hearth')"), 'The weak fire lit by a match, for good; then the R and the gold spines in its light');
  assert.ok(desk.includes("id === 'key' || '鑰匙孔很小") && desk.includes('bag.give(id, from)') && ITEM_TEXT.blotter && ITEM_TEXT.magnifier && GOALS.bookcase.hints === BOOKCASE_HINTS, 'The desk drawer opens to the little key: a magnifier and a blotter, both to the pocket');
  const { GOAL_CLUES } = await import(pathToFileURL(path.join(project, 'js/data/cabin-clues.js')).href);
  assert.deepEqual(GOAL_CLUES.bookcase, ['chair-note', 'letter-hearth'], 'The bookcase turns on the gold spines and the chair note only');
  assert.ok(music.includes("id === 'pin' ||") && music.includes("progress.placed.push('musicbox-catch')") && secret.includes("bag.give('pin'") && GIFT_HINTS.N.includes('撥針'), 'The music box drawer is caught until the brass pin from the postmark tray undoes it');
  assert.ok(globe.includes("accepts: id => id === 'magnifier'") && globe.includes("clue('globe-village'); clue('globe-base')") && !globe.includes("letter(parent, 'M',") && art.includes('The village as it was in 2003'), 'The globe holds the old village, read only with the magnifier');
  assert.deepEqual(CHAIR.lines, ["There's always room for more."]); assert.ok(NOTEBOOK['chair-note'].text.includes('留給更多'), 'The chair note in English, the clue book adds it in Chinese');
  assert.ok(BELLS.includes('鈴鐺') && GOING.includes('麋鹿好像又把飼料弄翻了') && play.includes('later(2000, chairNote)'), 'Bells outside, Santa goes out, the note on the chair');
  assert.ok(books.includes("cabin.glintBooks(GAPS.map(place => shelf[place]))") && scene.includes('glintBooks(ids = [])'), 'The four books that spell it light up');
});
await test('Santa 音樂盒底的抽屜：照交接表上第一次飛的順序彈音梳，抽屜彈開是尼爾斯留給新替身的吊飾', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [music, sound, css] = await Promise.all(['js/components/cabin-musicbox.js', 'js/components/cabin-sound.js', 'css/santa.css'].map(read));
  const { FLIGHT_ORDER } = await import(pathToFileURL(path.join(project, 'js/services/cabin-story.js')).href);
  assert.ok(music.includes("const drawer = element('button', 'musicbox-drawer', layer)") && music.includes("if (undone()) { if (card) return; slide(true); sound.play('open'); later(still() ? 0 : 750, combCard); return; }") && music.includes('if (playsOpen(played))') && music.includes("gift('N'); cabin.drawer('musicbox', { inside: { empty: true } }); clue('music-drawer');"), 'Opened only once its catch is undone (the drawer slides out, then its comb comes up close); the rules decide; the ornament is kept and written down');
  const comb = music.slice(music.indexOf('const COMB = ['), music.indexOf('];', music.indexOf('const COMB = [')));
  assert.deepEqual([...comb.matchAll(/\['([A-Z])', '([A-G]\d)'/g)].map(([, mark]) => mark).sort(), [...FLIGHT_ORDER].sort(), 'One tine for each substitute');
  assert.ok(sound.includes('pluck(note) {') && sound.includes('if (boxReady()) try { tone(PITCH[note]') && css.includes('@keyframes tine-ring'), 'The tines ring in the box\'s own voice');
});
await test('Santa 分揀架：依郵戳時間對交接表分信，分好兩封新信才到書桌，舊信封裡是歐拉的吊飾', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [secret, desk, css] = await Promise.all(['js/components/cabin-secret.js', 'js/components/cabin-desk.js', 'css/santa.css'].map(read));
  const { JOBS, RACK } = await import(pathToFileURL(path.join(project, 'js/data/cabin-secret.js')).href), { NOTEBOOK } = await import(pathToFileURL(path.join(project, 'js/data/cabin-clues.js')).href);
  assert.ok(JOBS.letters[1].includes('分揀架') && RACK.sign.includes('郵戳') && NOTEBOOK['rack-rule'].text === RACK.sign, 'The job says to start at the rack; its rule is on its sign and in the clue book');
  assert.ok(desk.includes("pending(volunteer, 'letters') && desk.sorted ?") && secret.includes('if (!sortsTo(id, mark)) {') && secret.includes('lit.forEach((cell, i) => cell.classList.toggle(\'is-lit\', i === at))') && secret.includes("gift('O');") && secret.includes('onLetters();'), 'Each letter is checked as it goes in, the shift log beside lights its cell; sorted, the new letters are answered right there (or at the desk); Ola\'s ornament is in the oldest envelope');
  assert.ok(secret.includes("else if (id === 'rack' && signedUp(volunteer)) sorting(page);") && !secret.slice(secret.indexOf('function sorting'), secret.indexOf('function showPiece')).includes('innerHTML'), 'The rack is for a signed-up substitute; words only through textContent');
  assert.ok(Object.values(RACK.places).every(place => place.length <= 3) && css.includes('.rack-letter[aria-pressed="true"]'), 'Short place names fit the envelope; a picked letter lifts');
});
await test('Santa 帽架上的舊拍立得：照片裡的雪人怎麼打扮，照著打扮院子的雪人，圍巾裡掉出艾洛的吊飾', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [snowmanUi, secret, photoUi] = await Promise.all(['js/components/cabin-snowman.js', 'js/components/cabin-secret.js', 'js/components/cabin-photo.js'].map(read));
  const { REMEMBERED, COMBOS, known } = await import(pathToFileURL(path.join(project, 'js/components/cabin-wardrobe.js')).href);
  assert.ok(Object.entries(REMEMBERED).every(([place, id]) => known(place, id)) && Object.keys(REMEMBERED).length === 4, 'The polaroid\'s outfit is four things the wardrobe has, one for each place');
  assert.ok(!COMBOS.some(combo => Object.entries(combo.needs).every(([place, id]) => REMEMBERED[place] === id)), 'It is not one of the outfits that already make him act');
  assert.ok(photoUi.includes('itemFor(id).draw(') && photoUi.includes('snowman({ paper: board }'), 'The polaroid is drawn from the snowman\'s own paper and accessories');
  assert.ok(secret.includes("if (id === 'hats') {") && secret.includes("clue('snowman-photo')") && snowmanUi.includes("progress.clues.includes('snowman-photo') && !progress.ornaments.includes('E')") && snowmanUi.includes("gift('E');"), 'Only once the polaroid has been seen; Elo\'s ornament falls from his scarf');
});
await test('Santa 五位替身的見面禮：各自顏色的紙雕吊飾藏在各自的地方，找齊了掛上聖誕樹，多一個你的', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [play, secret, wheel, ornamentsUi] = await Promise.all(['js/components/cabin-play.js', 'js/components/cabin-secret.js', 'js/components/cabin-wheel.js', 'js/components/cabin-ornaments.js'].map(read));
  const { GIFTS } = await import(pathToFileURL(path.join(project, 'js/services/cabin-story.js')).href), { NOTEBOOK } = await import(pathToFileURL(path.join(project, 'js/data/cabin-clues.js')).href);
  const { ORNAMENTS } = await import(pathToFileURL(path.join(project, 'js/components/cabin-ornaments.js')).href);
  assert.deepEqual(Object.keys(ORNAMENTS).sort(), [...GIFTS].sort(), 'One ornament from each of the five substitutes');
  for (const mark of GIFTS) assert.ok(ORNAMENTS[mark].note.endsWith(`—— ${mark}.`) && NOTEBOOK[`gift-${mark}`], `${mark}'s ornament has a note in their own hand and a line in the clue book`);
  const sources = (await Promise.all(['cabin-musicbox', 'cabin-secret', 'cabin-snowman', 'cabin-wheel'].map(name => read(`js/components/${name}.js`)))).join('\n');
  for (const mark of GIFTS) assert.ok(sources.includes(`gift('${mark}')`), `${mark}'s ornament is found somewhere`);
  assert.ok(play.includes("clue(`gift-${mark}`)") && play.includes('GIFTS.every(mark => progress.ornaments.includes(mark)) && !progress.tree') && secret.includes("const turn = element('button', 'register-sign', page, NOTES.hatLook)") && !secret.includes("id === 'hats' && finale.twist") && wheel.includes("gift('K')"), 'Each kept once; Holly\'s by turning her hat over, whenever (no hidden lock); all five hang on the tree, once');
  assert.ok(ornamentsUi.includes('export function treeCard') && !ornamentsUi.includes('innerHTML') && !ornamentsUi.includes('torn'), 'Paper ornaments on a paper tree; nothing torn');
});
await test('Santa 支線不會被錯過：線索本裡的見面禮進度與提示；雪花球大部分落定就看得到門牌；關鍵字母夠大', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [book, globe, hearth] = await Promise.all(['js/components/cabin-notebook.js', 'js/components/cabin-globe.js', 'js/components/cabin-hearth.js'].map(read));
  const { GIFT_HINTS, GIFT_ORDER } = await import(pathToFileURL(path.join(project, 'js/data/cabin-clues.js')).href), { GIFTS } = await import(pathToFileURL(path.join(project, 'js/services/cabin-story.js')).href);
  assert.deepEqual([...GIFT_ORDER].sort(), [...GIFTS].sort()); assert.ok(GIFTS.every(mark => GIFT_HINTS[mark]), 'A hint for every gift');
  assert.ok(book.includes('見面禮：找到 ${have.length}／${GIFTS.length}') && book.includes("progress.hints.gifts = asked + 1; hintJustAsked = 'gifts';"), 'The clue book counts the gifts found and hints at the next, one at a time');
  assert.ok(globe.includes('flakes.filter(flake => flake.still).length >= flakes.length * .85') && hearth.includes('Math.max(30, rects.mouth.width * .2)'), 'The sign is told once most snow is down; the carving is big enough to read');
});
await test('Santa 打磨（二）：信與名牌可以拖曳（放開被攔下也會結束）、音樂開著音梳也有聲、線改成紙雕筆觸', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [secret, sound, book, css] = await Promise.all(['js/components/cabin-secret.js', 'js/components/cabin-sound.js', 'js/components/cabin-notebook.js', 'css/santa.css'].map(read));
  assert.ok(secret.includes("on(node, 'pointerup', end); on(node, 'pointercancel', end); on(node, 'lostpointercapture', end);") && secret.includes("draggable(letter, '.rack-slot'") && secret.includes("draggable(pick, '.shift-cell'"), 'Letters and name tags can be dragged; a swallowed release still ends the drag');
  assert.ok(secret.includes('!node.contains(dragged)') && css.includes(':is(.rack-letter, .shift-pick) :is(.art-layer, img) { pointer-events: none; -webkit-user-drag: none;'), 'The drop finds what lies under the pointer, and the paper inside is never dragged off as an image');
  assert.ok(sound.includes('else if (on() && start())') && secret.includes("classList.add('shift-ring')") && !/\.shift-cell\[aria-pressed="true"\] \{ outline/.test(css), 'With the music on a tine still answers; the chosen cell is circled in pencil, not outlined');
  assert.ok(book.includes('const divider = parent => paperLayer(') && !/\.notebook-hints \{[^}]*border-top/.test(css), 'The clue book\'s parts are divided by a pencil line, not a ruled border');
});
await test('Wish 夜景：紙雕場景、滑鼠點亮聖誕燈、收藏區已移除', async () => {
  const html = await fs.readFile(path.join(project, 'wish.html'), 'utf8'), lights = await fs.readFile(path.join(project, 'js/components/wish-lights.js'), 'utf8'), css = await fs.readFile(path.join(project, 'css/wish.css'), 'utf8');
  assert.ok(!html.includes('wish-keepsakes') && !html.includes('envelope-list" id="envelope-list"'));
  assert.ok(lights.includes('pointermove') && lights.includes('LINGER') && css.includes('.wish-lights i.is-lit'));
  assert.ok((await fs.readFile(path.join(project, 'js/wish.js'), 'utf8')).includes('mountNightScene(room)'));
});
await test('Admin：三種狀態分頁、撤回與重新同意都有入口，規則沒有放寬', async () => {
  const js = await fs.readFile(path.join(project, 'js/admin.js'), 'utf8'), repo = await fs.readFile(path.join(project, 'js/services/wish-repository-core.js'), 'utf8'), html = await fs.readFile(path.join(project, 'admin.html'), 'utf8');
  for (const status of ['pending', 'approved', 'rejected']) assert.ok(html.includes(`data-status="${status}"`), status);
  assert.ok(js.includes('撤回公開') && js.includes('重新同意') && js.includes('confirm('));
  assert.ok(/wishesByStatus[\s\S]*?sdk\.limit\(50\)/.test(repo), 'Every page stays within the rules limit');
  assert.ok(js.includes('textContent=wish.content') && !js.includes('innerHTML'), 'Visitor text is never parsed as HTML');
});
await test('Wish 小屋與郵票：白煙、開門人物、郵票只留本機、訪客不用管連線', async () => {
  const html = await fs.readFile(path.join(project, 'wish.html'), 'utf8'), js = await fs.readFile(path.join(project, 'js/wish.js'), 'utf8'), cottage = await fs.readFile(path.join(project, 'js/components/wish-cottage.js'), 'utf8'), css = await fs.readFile(path.join(project, 'css/wish.css'), 'utf8'), repo = await fs.readFile(path.join(project, 'js/services/wish-repository-core.js'), 'utf8');
  assert.ok(!html.includes('cloud-retry') && html.includes('data-tone="night"') && html.includes('name="stamp"'));
  assert.ok(cottage.includes("'cottage-door'") && (cottage.match(/^  \['/gm) ?? []).length === 5 && cottage.includes('guest.classList.remove') && cottage.includes("classList.remove('door-open')"));
  assert.ok(css.includes('@keyframes smoke-rise') && css.includes('@keyframes sock-hover'));
  assert.ok(js.includes('setTimeout(connectCloud,retryDelay)'));
  assert.ok(!/\bstamp\b/.test(repo), 'Stored letter fields must stay exactly what the rules allow');
});
await test('頁尾互動主角：六頁各一個（Vending 是抽選機），遵守減少動態，全頁只留一個重點', async () => {
  const toys = await fs.readFile(path.join(project, 'js/components/foreground-toys.js'), 'utf8'), css = await fs.readFile(path.join(project, 'css/shared.css'), 'utf8');
  assert.ok(/const TOYS = \{ home: sled, intro: globe, game: surpriseBox, wish: wishingStar, santa: jingleBell, vending: lottery \}/.test(toys));
  // 2026-11-27: the market's lottery drum, turned by a press or by hand (once all the way round), a ball rolls into the
  // tray and its prize comes up (read out too); the footer's sides are the market's cocoa cart and the workshop's crayons.
  const ground = await fs.readFile(path.join(project, 'js/components/page-foreground.js'), 'utf8');
  assert.ok(toys.includes("toyButton(host, '轉動抽獎機')") && toys.includes("note.setAttribute('aria-live', 'polite')") && toys.includes('if (grip.turned >= 360) { grip = null; drop(); }') && css.includes('.toy-vending .toy-button { touch-action: none; }') && ground.includes('cocoaCart(parent, 262, 230)') && ground.includes('crayonBox(parent, 120, 200)'), 'A lottery drum to turn, and the market and the workshop on either side');
  assert.ok((toys.match(/motion\(\)\.matches/g) ?? []).length >= 3); assert.ok(css.includes('.toy-button:focus-visible'));
  for (const page of ['index', 'intro', 'game', 'wish', 'vending', 'santa']) assert.ok((await fs.readFile(path.join(project, `${page}.html`), 'utf8')).includes('data-foreground='), page);
});
await test('導覽燈串：五頁共用、等 Loading 結束才跑光、沒有 JS 時仍是一般連結', async () => {
  const shared = await fs.readFile(path.join(project, 'js/shared.js'), 'utf8'), lights = await fs.readFile(path.join(project, 'js/components/nav-lights.js'), 'utf8');
  const loader = await fs.readFile(path.join(project, 'js/site-loader.js'), 'utf8'), css = await fs.readFile(path.join(project, 'css/shared.css'), 'utf8');
  assert.ok(shared.includes('mountNavLights(nav)') && shared.includes("'pagehide'") && shared.includes('event.persisted'));
  assert.ok(loader.includes('site-loader:done') && lights.includes('site-loader:done') && lights.includes('prefers-reduced-motion'));
  assert.ok(css.includes('.site-nav.is-strung a') && !lights.includes('innerHTML'), 'The pills stay until JS builds the tags');
  assert.ok(!(await fs.readFile(path.join(project, 'index.html'), 'utf8')).includes('nav-tag'), 'Tags are decoration added by JS, not markup');
});
await test('首頁壓縮模型：骨架與動畫和原檔一致，體積明顯較小，頁面載入的是壓縮版', async () => {
  const gltf = async name => { const glb = await fs.readFile(path.join(project, `assets/models/${name}.glb`)); return { bytes: glb.length, data: JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)).trim()) }; };
  for (const name of ['santa-dance', 'reindeer']) {
    const source = await gltf(name), web = await gltf(`${name}-web`);
    assert.ok(web.bytes < 2e6 && web.bytes < source.bytes / 5, name);
    assert.deepEqual(web.data.nodes.map(node => node.name), source.data.nodes.map(node => node.name));
    assert.equal(web.data.skins[0].joints.length, source.data.skins[0].joints.length);
    assert.deepEqual(web.data.animations.map(clip => [clip.name, clip.channels.length]), source.data.animations.map(clip => [clip.name, clip.channels.length]));
  }
  const scene = await fs.readFile(path.join(project, 'js/components/characters-scene.js'), 'utf8');
  assert.ok(scene.includes('santa-dance-web.glb') && scene.includes('reindeer-web.glb') && scene.includes('setMeshoptDecoder'));
});
await test('背景音樂：六頁選單一致、不寫死 autoplay、壓縮音檔與清單相符、原檔保留', async () => {
  // One music widget for the whole visit (React mounts it once, so the song goes on from page to page); no page has its own.
  const widget = await fs.readFile(path.join(project, 'src/components/MusicWidget.jsx'), 'utf8'), app = await fs.readFile(path.join(project, 'src/App.jsx'), 'utf8');
  assert.ok(widget.includes('<div className="music-widget">') && widget.includes('<audio id="site-audio" preload="none" />') && !widget.includes('autoPlay') && widget.includes('const music = mountMusic(); return () => music.destroy();') && app.includes('<MusicWidget />'));
  for (const page of ['index', 'intro', 'game', 'wish', 'vending', 'santa']) { const html = await fs.readFile(path.join(project, `${page}.html`), 'utf8'); assert.ok(!html.includes('music-widget') && !html.includes('<audio'), page); }
  const manifest = JSON.parse(await fs.readFile(path.join(project, 'docs/AUDIO-ASSETS.json'), 'utf8'));
  assert.equal(manifest.tracks.length, 5);
  for (const track of manifest.tracks) {
    const bytes = await fs.readFile(path.join(project, 'assets/audio', track.file));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), track.sha256); assert.ok(bytes.length < 2.1e6 && bytes.length < track.sourceBytes * .6, track.file);
    await fs.access(path.join(project, 'assets', track.source));
  }
  const shared = await fs.readFile(path.join(project, 'js/shared.js'), 'utf8');
  for (const call of ['mountMusic()', 'mountNavLights(nav)', "mountForeground(document.querySelector('.page-foreground'))", 'mountSantaPlaceholders()']) assert.ok(shared.includes(call), call);
  const player = await fs.readFile(path.join(project, 'js/components/music-player.js'), 'utf8');
  assert.ok(player.includes('NotAllowedError') && player.includes('waitForGesture') && !player.includes('innerHTML'));
  assert.ok((await fs.readFile(path.join(project, 'css/shared.css'), 'utf8')).includes('prefers-reduced-motion'));
});
await test('手寫字型：芫荽 Iansui（OFL），網站用到的每個字都在子集裡，常用字另一檔只在需要時下載', async () => {
  const read = name => fs.readFile(path.join(project, name), 'utf8');
  const [tokens, shared, license, manifestText] = await Promise.all(['css/tokens.css', 'css/shared.css', 'assets/fonts/IANSUI-LICENSE.txt', 'docs/HAND-FONT.json'].map(read));
  const manifest = JSON.parse(manifestText);
  assert.ok(tokens.includes("--font-hand: Iansui, 'Noto Sans TC'") && !shared.includes('WishHand') && license.includes('SIL Open Font License'), 'The hand is Iansui under its own licence; the old subset is no longer used');
  const faces = shared.slice(shared.indexOf('/* hand-font:start'), shared.indexOf('/* hand-font:end */'));
  assert.ok(faces.indexOf('iansui-common.woff2') < faces.indexOf('iansui-site.woff2') && faces.includes('unicode-range: U+3000-303F,U+3400-4DBF,U+4E00-9FFF'), 'The common characters cover the CJK blocks; the site face comes after, so it wins for its own characters');
  for (const [name, sha] of Object.entries(manifest.files)) assert.equal(createHash('sha256').update(await fs.readFile(path.join(project, 'assets/fonts', name))).digest('hex'), sha, `${name} is the one scripts/build-hand-font.py cut`);
  // Every character the pages, scripts and styles use (but the generated glyph tables) was cut into the site face.
  const skip = new Set(['js/data/title-glyphs.js', 'js/data/heading-glyphs.js', 'js/data/cabin-cuts.js']);
  const walk = async dir => (await fs.readdir(path.join(project, dir), { withFileTypes: true })).flatMap(entry => entry.isDirectory() ? [] : [`${dir}/${entry.name}`]);
  const js = async dir => { const out = []; for (const entry of await fs.readdir(path.join(project, dir), { withFileTypes: true })) { if (entry.isDirectory()) out.push(...await js(`${dir}/${entry.name}`)); else if (entry.name.endsWith('.js')) out.push(`${dir}/${entry.name}`); } return out; };
  const files = [...(await fs.readdir(project)).filter(name => name.endsWith('.html')), ...(await walk('games')).filter(name => name.endsWith('.html')), ...await js('js'), ...(await walk('css')).filter(name => name.endsWith('.css'))].filter(name => !skip.has(name));
  const used = new Set((await Promise.all(files.map(read))).join(''));
  const missing = [...used].filter(char => char.codePointAt(0) > 0x2E7F && !manifest.site.includes(char));
  assert.deepEqual(missing, [], `Characters not in the hand font's subset (run scripts/build-hand-font.py): ${missing.join('')}`);
});
await test('設計規格：三種字型、三級字級，全部走設計變數', async () => {
  const tokens = await fs.readFile(path.join(project, 'css/tokens.css'), 'utf8'), families = new Set();
  for (const name of ['--fs-title', '--fs-body', '--fs-small', '--font-body', '--font-display', '--font-hand']) assert.ok(tokens.includes(name), name);
  for (const file of (await fs.readdir(path.join(project, 'css'))).filter(name => !name.startsWith('game2-') && name !== 'loader.css')) {
    const css = await fs.readFile(path.join(project, 'css', file), 'utf8');
    for (const [, value] of css.matchAll(/font-size:\s*([^;}]+)/g)) assert.match(value.trim(), /^(var\(--fs-(title|body|small)\)|inherit)$/, `${file}: ${value}`);
    for (const [, name] of css.matchAll(/@font-face\s*\{\s*font-family:\s*([^;]+);/g)) families.add(name);
  }
  assert.ok(families.size <= 2, 'Only the title and handwriting faces are downloaded; body text uses the system font');
  assert.ok(!/--font-(display|hand):[^;]*\bserif\b(?<!sans-serif)/.test(tokens), 'Chinese must not fall back to a serif face');
});
await test('頁面大標題：SVG 逐字紙片、共用晃動動畫、HTML 保留文字', async () => {
  const shared = await fs.readFile(path.join(project, 'css/shared.css'), 'utf8'), art = await fs.readFile(path.join(project, 'js/components/title-art.js'), 'utf8');
  assert.ok(shared.includes('@keyframes letter-wobble') && art.includes("'title-letter'") && art.includes('sr-only') && !art.includes('innerHTML'));
  const wish = await fs.readFile(path.join(project, 'wish.html'), 'utf8'), glyphs = await fs.readFile(path.join(project, 'js/data/heading-glyphs.js'), 'utf8');
  assert.ok(wish.includes('>The Wish Room</h1>'), 'Titles stay readable without JavaScript');
  assert.ok(glyphs.includes('christmas-games') && glyphs.includes('the-wish-room') && !glyphs.includes('santa-flying'), 'Only page titles are drawn; section headings stay text');
});
await test('讀信：信封開啟動畫、同款信紙、保留原生對話框與文字欄位', async () => {
  const html = await fs.readFile(path.join(project, 'wish.html'), 'utf8'), reader = await fs.readFile(path.join(project, 'js/components/wish-reader.js'), 'utf8'), css = await fs.readFile(path.join(project, 'css/wish-delivery.css'), 'utf8');
  assert.ok(html.includes('<dialog id="wish-dialog"') && !/id="wish-dialog"[\s\S]*?data-close-dialog[\s\S]*?<\/dialog>/.test(html.match(/<dialog id="wish-dialog"[\s\S]*?<\/dialog>/)[0]), 'Closing goes through the folding animation');
  for (const id of ['wish-dialog-title', 'wish-dialog-date', 'wish-dialog-content', 'wish-dialog-privacy', 'wish-dialog-stamp']) assert.ok(html.includes(`id="${id}"`), id);
  assert.ok(reader.includes("'cancel'") && reader.includes('prefers-reduced-motion') && reader.includes('airmailLetter') && !reader.includes('innerHTML'));
  assert.ok(/@media \(prefers-reduced-motion: no-preference\)[\s\S]*\.is-opening/.test(css), 'The letter must stay readable without animation');
});
await test('Loading：六頁各自主題、有時間上限、頁面動畫等它結束、畫面不依賴下載', async () => {
  const js = await fs.readFile(path.join(project, 'js/site-loader.js'), 'utf8'), css = await fs.readFile(path.join(project, 'css/loader.css'), 'utf8');
  for (const [page, kind] of [['index', 'home'], ['intro', 'intro'], ['game', 'game'], ['wish', 'wish'], ['vending', 'vending'], ['santa', 'santa']]) {
    const html = await fs.readFile(path.join(project, `${page}.html`), 'utf8');
    assert.ok(html.includes(`data-loader="${kind}"`), page);
    assert.ok(new RegExp(`\\b${kind}: ['\x60]`).test(js), kind);
  }
  assert.ok(js.includes('MAX_WAIT') && css.includes('animation-play-state: paused') && css.includes('prefers-reduced-motion'));
  // One document now: its first script picks the page's loader from the address, then the loader runs before anything paints.
  const shell = await realFs.readFile(path.join(project, 'index.html'), 'utf8');
  assert.match(shell, /<body>\s*<!--[^>]*-->\s*<script>\{ const pages = \{ '\/': 'home', '\/intro': 'intro', '\/game': 'game', '\/wish': 'wish', '\/vending': 'vending', '\/santa': 'santa' \};[^<]*<\/script>\s*<script src="\/js\/site-loader\.js"><\/script>/, 'Runs before the page paints');
  assert.ok(js.includes('room.cloud !== undefined') && js.includes('room.envelopes'), 'Wish waits for the letters as well as the tree');
  const wishHtml = await fs.readFile(path.join(project, 'wish.html'), 'utf8'), sdk = await fs.readFile(path.join(project, 'js/services/firebase-sdk.js'), 'utf8');
  const sdkVersion = sdk.match(/firebasejs\/([\d.]+)\//)[1]; assert.equal(wishHtml.match(/rel="modulepreload" href="[^"]*firebasejs\/[\d.]+/g).length, 3); assert.ok(!wishHtml.match(/firebasejs\/[\d.]+/g).some(item => !item.endsWith(sdkVersion)), 'Preloads must match the SDK version');
  const wishJs = await fs.readFile(path.join(project, 'js/wish.js'), 'utf8'); assert.ok(wishJs.indexOf('\n  connectCloud();') > 0 && wishJs.indexOf('\n  connectCloud();') < wishJs.indexOf('\n  startScene();') && (wishJs.match(/room\.dataset\.cloud=/g) ?? []).length === 2, 'A failed mailbox must still release the loader');
  assert.ok(!(await fs.readFile(path.join(project, 'admin.html'), 'utf8')).includes('site-loader'));
  assert.ok(!js.includes('.png') && !js.includes('<img') && !css.includes('url('), 'The loader must paint without waiting for any download');
});
await test('翻頁倒數：只翻變動的數字、減少動態不翻、天數位數改變時重建', async () => {
  const env = environment();
  const { mountFlipCounter } = await env.evaluate('js/components/flip-counter.js');
  const faces = card => card.children.map(face => face.children[0].textContent);
  const host = new (env.element('x').constructor)();
  const counter = mountFlipCounter(host);
  counter.set('54'); assert.equal(host.children.length, 2); assert.deepEqual(faces(host.children[1]), ['4', '4', '4', '4']);
  const [tens, ones] = host.children;
  counter.set('53');
  assert.equal(host.children[0], tens); assert.equal(tens.classList.contains('is-flipping'), false);
  assert.equal(ones.classList.contains('is-flipping'), true); assert.deepEqual(faces(ones), ['3', '4', '4', '3']);
  ones.children[3].dispatch('animationend');
  assert.equal(ones.classList.contains('is-flipping'), false); assert.equal(faces(ones)[1], '3');
  counter.set('100'); assert.equal(host.children.length, 3); assert.notEqual(host.children[0], tens);
  env.window.matchMedia = () => ({ matches: true });
  const still = new (env.element('x').constructor)(), calm = mountFlipCounter(still);
  calm.set('10'); calm.set('09');
  assert.equal(still.children[1].classList.contains('is-flipping'), false); assert.deepEqual(faces(still.children[1]), ['9', '9', '9', '9']);
});
await test('倒數：跨日、台灣時區、聖誕日與下一年度', async () => {
  const env = environment();
  const { getChristmasCountdown: countdown } = await env.evaluate('js/home.js');
  const before = countdown(new Date('2026-12-24T23:59:59+08:00'));
  assert.equal(before.seconds, 1); assert.equal(before.days, 0); assert.equal(before.isChristmas, false);
  const midnight = countdown(new Date('2026-12-24T16:00:00Z'));
  assert.equal(midnight.isChristmas, true); assert.equal(midnight.seconds, 0);
  assert.equal(countdown(new Date('2026-12-25T23:59:59+08:00')).isChristmas, true);
  assert.equal(countdown(new Date('2026-12-26T00:00:00+08:00')).year, 2027);
  // Mounted by the Home page (React) and unmounted when it closes: the clock stops, and starts again on the next visit.
  const { mount } = await env.evaluate('js/home.js'); const unmount = mount(); assert.equal(env.intervals.size, 1);
  unmount(); assert.equal(env.intervals.size, 0); mount(); assert.equal(env.intervals.size, 1);
  const santa = env.element('#santa-dialogue'); const old = santa.textContent;
  env.element('.storybook').dispatch('character:speak',{detail:{character:'santa'}}); assert.notEqual(santa.textContent, old);
});
await test('願望：持久儲存、損壞資料、額滿與權限失敗', async () => {
  const env = environment(); let raw = null, blocked = false;
  env.sandbox.localStorage = { getItem: () => raw, setItem: (_key, value) => { if (blocked) throw new Error('QuotaExceededError'); raw = value; } };
  const storage = await env.evaluate('js/services/wish-storage.js');
  assert.equal(storage.readWishes().length, 0);
  const wish = { id: 'test', nickname: '測試', content: '<script>alert(1)</script>', createdAt: '2026-10-28T06:00:00Z' };
  storage.saveWishes([wish]); assert.equal(storage.readWishes()[0].content, wish.content);
  const saved = raw; blocked = true; assert.throws(() => storage.saveWishes([])); assert.equal(raw, saved);
  blocked = false; raw = '{broken'; assert.throws(() => storage.readWishes());
  raw = JSON.stringify({version:1,wishes:[{...wish,content:12}]}); assert.throws(() => storage.readWishes());
  assert.throws(() => storage.saveWishes(Array(61).fill(wish)));
});
await test('舊單關原型（保留檔）：開始、鎖定、重玩及完成', async () => {
  const env = environment();
  const root = new Element(); root.querySelector = env.element;
  const { initMatchingGame } = await env.evaluate('js/games/matching.js'); initMatchingGame(root);
  const board = env.element('#matching-board');
  assert.equal(board.children.length, 12); assert.ok(board.children.every(c => c.disabled));
  env.element('#match-start').dispatch('click'); assert.equal(root.dataset.state, 'playing');
  const first = board.children[0], other = board.children.find(c => c.dataset.gift !== first.dataset.gift);
  first.dispatch('click'); first.dispatch('click'); assert.equal(env.element('#flip-count').textContent, '1');
  other.dispatch('click'); assert.equal(env.timeouts.size, 1);
  board.children.find(c => c !== first && c !== other).dispatch('click'); assert.equal(env.element('#flip-count').textContent, '2');
  env.element('#match-restart').dispatch('click'); assert.equal(env.timeouts.size, 0); assert.equal(env.intervals.size, 0);
  assert.equal(env.element('#flip-count').textContent, '0');
  const grouped = new Map();
  board.children.forEach(card => { const group = grouped.get(card.dataset.gift) ?? []; group.push(card); grouped.set(card.dataset.gift, group); });
  for (const cards of grouped.values()) { cards[0].dispatch('click'); cards[1].dispatch('click'); }
  assert.equal(env.element('#match-count').textContent, '6'); assert.equal(env.element('#flip-count').textContent, '12');
  assert.equal(root.dataset.state, 'complete'); assert.equal(env.intervals.size, 0); assert.ok(board.children.every(c => c.disabled));
  assert.match(env.element('#match-status').textContent, /全部配對成功/);
  env.window.dispatch('pagehide'); env.window.dispatch('pageshow', {persisted:true}); assert.equal(root.dataset.state, 'ready');
});
await test('雪橇：鍵盤移動、暫停恢復、碰撞、重玩與焦點離開', async () => {
  const env = environment(), root = new Element(); root.querySelector = env.element;
  const canvas = env.element('#sleigh-canvas'); canvas.width = 1000; canvas.height = 360;
  const context = { clearRect(){}, fillRect(x,y,w,h){ if (w===110 && h===44) this.playerY=y; }, beginPath(){}, moveTo(){}, lineTo(){}, stroke(){}, fillText(){} };
  canvas.getContext = () => context;
  const { initSleighGame } = await env.evaluate('js/games/sleigh.js'); initSleighGame(root);
  let time = 0;
  function frames(count) { for (let i=0; i<count; i++) { time+=20; const callbacks=[...env.frames.values()]; env.frames.clear(); callbacks.forEach(cb=>cb(time)); } }
  assert.equal(root.dataset.state,'ready'); env.element('#sleigh-start').dispatch('click'); assert.equal(root.dataset.state,'playing');
  root.dispatch('keydown',{key:'ArrowUp'}); frames(15); assert.ok(context.playerY < 158);
  env.document.dispatch('keyup',{key:'ArrowUp'});
  root.dispatch('keydown',{key:'Escape'}); assert.equal(root.dataset.state,'paused'); assert.equal(env.frames.size,0);
  env.element('#sleigh-start').dispatch('click'); assert.equal(root.dataset.state,'playing');
  env.element('#sleigh-restart').dispatch('click'); assert.equal(env.element('#sleigh-score').textContent,'0');
  root.dispatch('focusout',{relatedTarget:null}); assert.equal(root.dataset.state,'paused');
  env.element('#sleigh-start').dispatch('click');
  // 固定中心路徑生成障礙，驗證實際碰撞終止。
  const oldRandom = Math.random; Math.random=()=>.5;
  try { for (let i=0; i<1000 && root.dataset.state==='playing'; i++) frames(1); } finally { Math.random=oldRandom; }
  assert.equal(root.dataset.state,'over'); assert.equal(env.frames.size,0); assert.match(env.element('#sleigh-status').textContent,/碰到障礙物/);
  env.element('#sleigh-start').dispatch('click'); assert.equal(root.dataset.state,'playing');
  env.window.dispatch('pagehide'); assert.equal(root.dataset.state,'paused'); assert.equal(env.frames.size,0);
});
await test('game2：原始副本雜湊、22 張圖片與正式載入入口', async () => {
  const source = JSON.parse(await fs.readFile(path.join(project, 'docs/GAME2-UPSTREAM.json'), 'utf8'));
  assert.equal(source.files.length, 26);
  assert.equal(source.files.filter(f => f.path.startsWith('images/')).length, 22);
  for (const file of source.files) {
    const data = await fs.readFile(path.join(project, source.pristineDirectory, file.path));
    assert.equal(createHash('sha256').update(data).digest('hex'), file.sha256, file.path);
  }
  const host = await fs.readFile(path.join(project, 'game.html'), 'utf8');
  assert.match(host, /<iframe[^>]+src="games\/christmas-matching\.html\?v=[0-9a-f]{10}"/);
  assert.ok(!host.includes('matching-start-shortcut'));
  const script = await fs.readFile(path.join(project, 'js/game.js'), 'utf8');
  assert.ok(!script.includes('initChristmasMatchingGame')); 
  const css = await fs.readFile(path.join(project, 'css/game2-matching.css'), 'utf8');
  for (const match of css.matchAll(/url\(['"]?([^)'"\s]+)['"]?\)/g)) {
    const file = localRef(match[1]);
    if (file) await fs.access(path.resolve(project, 'css', file));
  }
});

async function game2Environment() {
  const env = environment();
  const root = new Element(); root.querySelector = env.element;
  root.parentElement = new Element(); root.parentElement.querySelector = env.element;
  const { initChristmasMatchingGame, levelConfig } = await env.evaluate('js/games/game2-matching.js');
  const game = initChristmasMatchingGame(root);
  function flush(delay) {
    for (const [id, callback] of [...env.timeouts]) {
      if (callback.delay === delay) { env.timeouts.delete(id); callback(); }
    }
  }
  function solve() {
    const groups = new Map();
    env.element('#card-grid').children.forEach(card => {
      const group = groups.get(card.dataset.id) ?? []; group.push(card); groups.set(card.dataset.id, group);
    });
    for (const cards of groups.values()) { cards[0].dispatch('click'); cards[1].dispatch('click'); }
  }
  return { ...env, root, game, levelConfig, flush, solve, initChristmasMatchingGame };
}

await test('game2：開始時焦點放在卡片區而不是卡片，任何裝置都不會出現焦點框', async () => {
  for (const input of ['pointerdown', 'keydown']) {
    const env = await game2Environment();
    env.root.dispatch(input); env.element('#start-btn').dispatch('click');
    assert.ok(env.element('#card-grid').focused, `${input}：卡片區取得焦點`);
    assert.ok(!env.element('#card-grid').children.some(card => card.focused), `${input}：沒有卡片被程式選取`);
    env.game.destroy();
  }
  const html = await fs.readFile(path.join(project, 'games/christmas-matching.html'), 'utf8'), css = await fs.readFile(path.join(project, 'css/game2-matching.css'), 'utf8');
  assert.match(html, /id="card-grid"[^>]*tabindex="-1"/); assert.match(css, /\.card-grid:focus \{ outline: none; \}/);
});

await test('game2：五關牌數、秒數、雙卡翻牌計數、錯配鎖定與通關', async () => {
  const env = await game2Environment();
  assert.equal(env.root.dataset.state, 'ready');
  env.element('#start-btn').dispatch('click');
  const expected = [[4,25],[6,40],[8,55],[10,70],[12,85]];
  for (let index = 0; index < expected.length; index++) {
    const [pairs, seconds] = expected[index];
    assert.equal(env.game.getState().level, index + 1);
    assert.equal(env.game.getState().remainingTime, seconds);
    const board = env.element('#card-grid');
    assert.equal(board.children.length, pairs * 2);
    const first = board.children[0], other = board.children.find(c => c.dataset.id !== first.dataset.id);
    first.dispatch('click'); first.dispatch('click'); assert.equal(env.game.getState().flipCount, 0);
    other.dispatch('click'); assert.equal(env.game.getState().flipCount, 1);
    const third = board.children.find(c => c !== first && c !== other);
    third.dispatch('click'); assert.equal(third.classList.contains('flipped'), false);
    assert.ok([...env.timeouts.values()].some(callback => callback.delay === 700));
    env.flush(700); assert.ok(!first.classList.contains('flipped'));
    env.solve();
    assert.equal(env.game.getState().pairs, pairs);
    assert.equal(env.game.getState().flipCount, pairs + 1);
    assert.equal(env.intervals.size, 0);
    assert.equal(env.root.dataset.state, 'level-completing');
    env.flush(500);
    assert.equal(env.root.dataset.state, index === 4 ? 'complete' : 'level-complete');
    assert.ok(env.element('#modal-banner').src.endsWith(index === 4 ? '/images/game2/win.webp' : '/images/game2/next.webp'));
    if (index < 4) env.element('#modal-btn').dispatch('click');
  }
  assert.equal(env.root.events.filter(e => e.type === 'matching:complete').length, 1);
  env.element('#modal-btn').dispatch('click'); assert.equal(env.game.getState().level, 1);
  env.game.destroy(); assert.equal(env.intervals.size, 0); assert.equal(env.timeouts.size, 0);
});

await test('game2：逾時重玩當關、Restart 回第一關與延遲回呼清理', async () => {
  const env = await game2Environment();
  env.element('#start-btn').dispatch('click'); env.solve(); env.flush(500); env.element('#modal-btn').dispatch('click');
  assert.equal(env.game.getState().level, 2);
  for (let i = 0; i < 40; i++) [...env.intervals.values()].forEach(callback => callback());
  assert.equal(env.root.dataset.state, 'timeout'); assert.equal(env.game.getState().remainingTime, 0);
  assert.ok(env.element('#modal-banner').src.endsWith('/images/game2/timeout.webp'));
  env.element('#modal-btn').dispatch('click'); assert.equal(env.game.getState().level, 2); assert.equal(env.game.getState().remainingTime, 40);
  env.element('#restart-btn').dispatch('click'); assert.equal(env.game.getState().level, 1); assert.equal(env.game.getState().remainingTime, 25);
  const board = env.element('#card-grid'); const first = board.children[0];
  first.dispatch('click'); board.children.find(c => c.dataset.id !== first.dataset.id).dispatch('click');
  const staleMismatch = [...env.timeouts.values()][0];
  env.element('#restart-btn').dispatch('click'); assert.equal(env.timeouts.size, 0);
  const fresh = board.children[0]; fresh.dispatch('click'); staleMismatch();
  assert.equal(fresh.classList.contains('flipped'), true);
  board.children.find(c => c !== fresh && c.dataset.id === fresh.dataset.id).dispatch('click');
  assert.equal(env.game.getState().pairs, 1);
  env.element('#restart-btn').dispatch('click'); env.solve();
  const staleWin = [...env.timeouts.values()][0];
  env.element('#restart-btn').dispatch('click'); staleWin();
  assert.equal(env.root.dataset.state, 'playing'); assert.ok(env.element('#modal-overlay').classList.contains('hidden'));
  env.game.destroy();
  assert.equal(env.element('#start-btn').listeners.click.length, 0);
  const restored = env.initChristmasMatchingGame(env.root);
  assert.equal(env.root.dataset.state, 'ready'); assert.equal(env.element('#start-btn').listeners.click.length, 1);
  restored.destroy();
});
await test('兩份 GLB、七張原畫完整性、內嵌材質與 Three.js 依賴', async () => {
  for (const [name, clip] of [['santa-new', 'dance_02'], ['santa-dance', 'dance_02'], ['reindeer', 'preset:quadruped:walk'], ['santa-dance-web', 'dance_02'], ['reindeer-web', 'preset:quadruped:walk']]) {
    const metadata = JSON.parse(await fs.readFile(path.join(project, `assets/models/${name}.json`), 'utf8'));
    const glb = await fs.readFile(path.join(project, `assets/models/${name}.glb`));
    assert.equal(createHash('sha256').update(glb).digest('hex'), metadata.sha256);
    assert.equal(glb.toString('ascii', 0, 4), 'glTF'); assert.equal(glb.readUInt32LE(4), 2); assert.equal(glb.readUInt32LE(8), glb.length);
    const data = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)).trim());
    assert.ok(data.animations.some(animation => animation.name === clip));
    assert.ok(data.images.every(image => typeof image.bufferView === 'number' && !image.uri));
    assert.ok(data.buffers.every(buffer => !buffer.uri));
  }
  const upstream = JSON.parse(await fs.readFile(path.join(project, 'vendor/three/UPSTREAM.json'), 'utf8'));
  for (const [file, hash] of Object.entries(upstream.files)) assert.equal(createHash('sha256').update(await fs.readFile(path.join(project, 'vendor/three', file))).digest('hex'), hash);
  const html = await fs.readFile(path.join(project, 'index.html'), 'utf8');
  assert.ok((await fs.readFile(path.join(project, 'vite.config.js'), 'utf8')).includes("resolve: { alias: { three: fileURLToPath(new URL('./vendor/three/build/three.module.js', import.meta.url)) } }"), 'Every page takes Three.js from the vendored copy');
  assert.ok(!html.includes('<model-viewer')); assert.ok(!html.includes('CHARACTER PLACEHOLDER'));
  const source = await fs.readFile(path.join(project, 'js/components/characters-scene.js'), 'utf8');
  assert.equal((source.match(/new THREE.WebGLRenderer/g) ?? []).length, 1);
  assert.ok(source.includes('assets/models/santa-dance-web.glb')); assert.ok(!source.includes('assets/models/santa-dance.glb')); assert.ok(!source.includes('assets/models/santa-claus.glb')); assert.ok(!source.includes('assets/models/santa-new.glb'));
  const heroSource = await fs.readFile(path.join(project, 'js/game-hero.js'), 'utf8');
  assert.ok(heroSource.includes('assets/models/santa-new.glb')); assert.ok(!heroSource.includes('assets/models/santa-dance.glb'));
  const art = JSON.parse(await fs.readFile(path.join(project,'docs/STORYBOOK-ASSETS.json'),'utf8'));
  assert.equal(Object.keys(art.artwork).length,7);
  for (const asset of Object.values(art.artwork)) assert.equal(createHash('sha256').update(await fs.readFile(path.join(project,asset.path))).digest('hex'),asset.sha256);
});
await test('旋轉、觸控捲動、回正、動畫選擇與全角度視野', async () => {
  const env = environment(); const motion = await env.evaluate('js/components/character-motion.js');
  assert.equal(motion.chooseAnimation([{name:'walk'}, {name:'idle'}]).name, 'idle');
  assert.equal(motion.chooseAnimation([{name:'preset:quadruped:walk'}]).name, 'preset:quadruped:walk');
  assert.equal(motion.chooseAnimation([]), null);
  assert.equal(motion.gestureIntent(2,3,'touch'), 'pending');
  assert.equal(motion.gestureIntent(2,40,'touch'), 'scroll');
  assert.equal(motion.gestureIntent(40,2,'touch'), 'rotate');
  assert.equal(motion.gestureIntent(2,40,'mouse'), 'rotate');
  assert.ok(Math.abs(motion.wrapAngle(Math.PI*7) - Math.PI) < 1e-10);
  assert.equal(motion.returnAngle(2, .1, true), 0);
  let angle = 2; for (let i = 0; i < 240; i++) angle = motion.returnAngle(angle, 1/60);
  assert.equal(angle, 0);
  for (const aspect of [.6, 1, 1.1, 1.5]) {
    const h = motion.fitViewHeight(2.15, 1.4, aspect);
    assert.ok(2*1.4 <= h*aspect*.88 + 1e-10);
    assert.ok(2.15*Math.cos(.075)+2*1.4*Math.sin(.075) <= h*.79 + 1e-10);
  }
});
await test('真實 GLB 骨架解析及完整動畫姿勢包絡（貼圖解碼以替身隔離）', async () => {
  const env = environment(); env.sandbox.setTimeout = setTimeout;
  const THREE = await env.evaluate('vendor/three/build/three.module.js');
  const { GLTFLoader } = await env.evaluate('vendor/three/examples/jsm/loaders/GLTFLoader.js');
  const { animationBounds, disposeModel } = await env.evaluate('js/components/characters-scene.js');
  const loader = new GLTFLoader();
  loader.register(() => ({name:'TEST_TEXTURES', loadTexture: () => Promise.resolve(new THREE.Texture())}));
  for (const [name, clipName] of [['santa-dance', 'dance_02'], ['reindeer', 'preset:quadruped:walk']]) {
    const data = await fs.readFile(path.join(project, `assets/models/${name}.glb`));
    env.sandbox.ArrayBuffer = data.buffer.constructor;
    const gltf = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset+data.byteLength), '');
    assert.equal(gltf.animations[0].name, clipName);
    const mixer = new THREE.AnimationMixer(gltf.scene);
    mixer.clipAction(gltf.animations[0]).setLoop(THREE.LoopRepeat, Infinity).play();
    const bounds = await animationBounds(gltf.scene, mixer, gltf.animations[0]);
    const size = bounds.getSize(new THREE.Vector3());
    assert.ok([size.x, size.y, size.z].every(n => Number.isFinite(n) && n > .1 && n < 3));
    mixer.update(.5);
    assert.ok(mixer.time > 0);
    mixer.stopAllAction(); mixer.uncacheRoot(gltf.scene); disposeModel(gltf.scene);
  }
});

await test('舊 Santa 元件（保留檔）操作：載入／錯誤／重試、待機播放、減少動態、輕點與拖曳分離', async () => {
  const env = environment(); const root = new Element(); root.querySelector = env.element;
  const viewer = env.element('#santa-model'); viewer.setAttribute('src', 'assets/models/santa-claus.glb');
  viewer.availableAnimations = ['idle']; viewer.paused = true;
  viewer.pause = () => { viewer.paused = true; }; viewer.play = () => { viewer.paused = false; }; viewer.jumpCameraToGoal = () => { viewer.reset = true; };
  const motion = new Element(); motion.matches = false; env.window.matchMedia = () => motion;
  env.document.baseURI = 'http://localhost:5500/index.html';
  env.element('#santa-model-progress').querySelector = () => env.element('#progress-fill');
  env.element('.model-poster').querySelector = () => env.element('.model-poster strong');
  let talkCount = 0; env.element('#santa-character').addEventListener('click', () => talkCount++);
  const { mountCharacterModel } = await env.evaluate('js/components/character-model.js');
  const component = mountCharacterModel(root, { loadViewer: async () => {} });
  await Promise.resolve();
  viewer.dispatch('load'); assert.equal(env.element('[data-model-slot="santa"]').dataset.state, 'ready');
  assert.equal(env.element('#santa-animation').disabled, false); assert.equal(viewer.paused, true);
  viewer.dispatch('progress', { detail: { totalProgress: .5 } }); assert.equal(env.element('#progress-fill').style.width, '50%');
  env.element('#santa-animation').click(); assert.equal(viewer.paused, false);
  motion.matches = true; motion.dispatch('change'); assert.equal(viewer.paused, true); assert.equal(viewer.interpolationDecay, 0);
  env.element('#santa-reset').click(); assert.equal(viewer.reset, true);
  const pointer = {button:0,isPrimary:true,pointerId:1,clientX:10,clientY:10};
  viewer.dispatch('pointerdown', pointer); viewer.dispatch('pointerup', pointer); assert.equal(talkCount, 1);
  viewer.dispatch('pointerdown', pointer); viewer.dispatch('pointermove', {...pointer,clientX:80}); viewer.dispatch('pointerup', pointer); assert.equal(talkCount, 1);
  env.document.hidden = true; viewer.paused = false; env.document.dispatch('visibilitychange'); assert.equal(viewer.paused, true);
  viewer.dispatch('error'); assert.equal(env.element('[data-model-slot="santa"]').dataset.state, 'error'); assert.equal(env.element('#santa-model-download').hidden, false);
  env.element('#santa-model-retry').click(); await Promise.resolve(); assert.match(viewer.src, /retry=1/);
  viewer.dispatch('load'); assert.equal(env.element('[data-model-slot="santa"]').dataset.state, 'ready');
  component.destroy(); assert.equal(viewer.listeners.load.length, 0);
  mountCharacterModel(root, { loadViewer: async () => { throw new Error('Module unavailable'); } });
  await new Promise(resolve => setImmediate(resolve)); assert.equal(env.element('[data-model-slot="santa"]').dataset.state, 'error');
});
await test('雙角色目前控制器：單 Renderer、拖曳／捲動分流、動畫暫停、回正及釋放', async () => {
  const real = environment(); const THREE = await real.evaluate('vendor/three/build/three.module.js');
  const renderers = [], disposed = {geometry:0, material:0};
  class Renderer {
    constructor() { renderers.push(this); this.domElement = new Element(); this.shadowMap = {}; this.renders = []; }
    setClearColor() {} setPixelRatio(n) { this.dpr = n; } getPixelRatio() { return this.dpr; }
    setSize() {} setScissorTest() {} clear() {} setViewport() {} setScissor() {}
    render(scene) { this.renders.push(scene); } dispose() { this.disposed = true; } forceContextLoss() { this.lost = true; }
  }
  class PMREM { fromScene() { return {texture:new THREE.Texture(), dispose() {}}; } dispose() {} }
  let santaLoads = 0;
  class Loader {
    setMeshoptDecoder() { return this; }
    async loadAsync(src) {
      const scene = new THREE.Group();
      const geometry = new THREE.BoxGeometry(.5,1,.5), material = new THREE.MeshStandardMaterial();
      geometry.addEventListener('dispose', () => disposed.geometry++); material.addEventListener('dispose', () => disposed.material++);
      scene.add(new THREE.Mesh(geometry, material));
      const shortSanta = !src.includes('reindeer') && ++santaLoads === 1;
      const clip = new THREE.AnimationClip(src.includes('reindeer') ? 'walk' : 'dance_02', shortSanta ? .5 : 5, [new THREE.NumberKeyframeTrack('.rotation[y]', [0,5], [0,.1])]);
      return {scene, animations:[clip]};
    }
  }
  const env = environment({
    [path.join(project, 'vendor/three/build/three.module.js')]: {...THREE, WebGLRenderer:Renderer, PMREMGenerator:PMREM},
    [path.join(project, 'vendor/three/examples/jsm/loaders/GLTFLoader.js')]: {GLTFLoader:Loader},
    [path.join(project, 'vendor/three/examples/jsm/libs/meshopt_decoder.module.js')]: {MeshoptDecoder:{}},
  });
  let now = 0; env.sandbox.performance.now = () => now;
  env.sandbox.setTimeout = callback => { queueMicrotask(callback); return 0; };
  Object.assign(env.window, {innerWidth:1200, innerHeight:900, devicePixelRatio:2});
  const motion = new Element(); motion.matches = false; env.window.matchMedia = () => motion;
  const root = new Element(); root.prepend = child => root.children.unshift(child);
  root.getBoundingClientRect = () => ({left:0, top:0, width:1200,height:900});
  const cards = ['santa','reindeer'].map((id, i) => {
    const card = new Element(), nodes = new Map();
    card.querySelector = selector => { if (!nodes.has(selector)) nodes.set(selector, new Element()); return nodes.get(selector); };
    const slot = card.querySelector('[data-model-slot]'); slot.clientWidth = 400;
    slot.getBoundingClientRect = () => ({left:i*500, right:i*500+400, top:100,bottom:500,width:400,height:400});
    let captured = false; slot.hasPointerCapture = () => captured; slot.setPointerCapture = () => {captured=true;}; slot.releasePointerCapture = () => {captured=false;};
    return card;
  });
  root.querySelector = selector => cards[selector === '#santa-card' ? 0 : 1];
  const {mountCharacters} = await env.evaluate('js/components/characters-scene.js');
  const controller = mountCharacters(root); assert.equal(mountCharacters(root), controller);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(renderers.length, 1); assert.equal(root.children.length, 1);
  assert.equal(cards[0].querySelector('[data-model-slot]').dataset.state,'error');
  assert.equal(cards[0].querySelector('.model-fallback').hidden,true);
  assert.match(cards[0].querySelector('.model-status').textContent,/缺少涵蓋第 1–4 秒/);
  assert.equal(cards[1].querySelector('[data-model-slot]').dataset.state,'ready');
  cards[0].querySelector('[data-model-action="retry"]').click();
  assert.equal(cards[0].querySelector('[role="progressbar"]').value,0);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(renderers.length,1); assert.equal(santaLoads,2);
  for (const card of cards) assert.equal(card.querySelector('[data-model-slot]').dataset.state, 'ready');
  function frame(delta = 17) { now += delta; const callbacks = [...env.frames.values()]; env.frames.clear(); callbacks.forEach(cb => cb(now)); }
  frame(); assert.equal(renderers[0].renders.length, 2); assert.equal(renderers[0].dpr, 1.5);
  const slot = cards[0].querySelector('[data-model-slot]'); let talks = 0;
  slot.addEventListener('character:speak', () => talks++);
  const pointer = {button:0,isPrimary:true,pointerId:1,pointerType:'touch',clientX:100,clientY:100,cancelable:true};
  slot.dispatch('pointerdown',pointer); slot.dispatch('pointermove',{...pointer,clientY:160}); slot.dispatch('pointerup',pointer);
  assert.equal(talks,0); assert.equal(slot.hasPointerCapture(),false);
  slot.dispatch('pointerdown',pointer); slot.dispatch('pointerup',pointer); slot.dispatch('click',{detail:1}); assert.equal(talks,1);
  slot.dispatch('keydown',{key:'Enter',repeat:false}); slot.dispatch('click',{detail:0}); assert.equal(talks,2);
  // A tap far outside the model is handed to the scenery behind it; nobody claims it here, so the character still speaks.
  let passed = 0; slot.addEventListener('character:pass-through', () => passed++);
  slot.dispatch('pointerdown',pointer); slot.dispatch('pointerup',pointer); slot.dispatch('click',{detail:1,clientX:-9999,clientY:-9999}); assert.equal(passed,1); assert.equal(talks,3);
  slot.dispatch('keydown',{key:'Enter',repeat:false}); slot.dispatch('click',{detail:0}); assert.equal(talks,4);
  slot.dispatch('keydown',{key:'Enter',repeat:true}); assert.equal(talks,4);
  slot.dispatch('pointerdown',pointer); slot.dispatch('pointermove',{...pointer,clientX:300}); frame();
  const scene = renderers[0].renders.at(-2); const turn = scene.children.find(node => node.isGroup);
  assert.ok(Math.abs(turn.rotation.y) > 2); assert.equal(slot.hasPointerCapture(),true);
  slot.dispatch('pointerup',pointer); slot.dispatch('click',{detail:1}); assert.equal(talks,4); for (let i=0;i<240;i++) frame(); assert.equal(turn.rotation.y,0);
  slot.dispatch('keydown',{key:'p',repeat:false}); assert.equal(slot.dataset.animation,'paused');
  slot.dispatch('keydown',{key:'p',code:'KeyP',metaKey:true,repeat:false}); assert.equal(slot.dataset.animation,'paused');
  slot.dispatch('keydown',{key:'ㄣ',code:'KeyP',repeat:false}); assert.equal(slot.dataset.animation,'playing');
  slot.dispatch('keydown',{key:'p',repeat:false}); assert.equal(slot.dataset.animation,'paused');
  assert.equal(cards[1].querySelector('[data-model-slot]').dataset.animation,'playing');
  motion.matches = true; motion.dispatch('change'); assert.equal(cards[1].querySelector('[data-model-slot]').dataset.animation,'paused');
  env.document.hidden = true; env.document.dispatch('visibilitychange'); assert.equal(env.frames.size,0);
  controller.destroy(); controller.destroy();
  assert.equal(renderers[0].disposed,true); assert.equal(renderers[0].lost,true);
  assert.equal(disposed.geometry,3); assert.equal(disposed.material,3); assert.equal(slot.listeners.pointerdown.length,0);
});
await test('首頁 3D 初始化失敗：可見錯誤／重試、避免重複掛載與離頁取消', async () => {
  const env = environment();
  env.document.querySelector = selector => selector === '#characters' ? null : env.element(selector);
  const {mountCharacterScene} = await env.evaluate('js/santa-model.js');
  const root = new Element(), slots=[new Element(),new Element()], fallbacks=[new Element(),new Element()], statuses=[new Element(),new Element()], retries=[new Element(),new Element()];
  const selectors={'[data-model-slot]':slots,'.model-fallback':fallbacks,'.model-status':statuses,'[data-model-action="retry"]':retries};
  root.querySelectorAll = selector => selectors[selector];
  let attempts=0, mounts=0, destroyed=0; const waiting=[];
  const entry = mountCharacterScene(root,{loadScene:async()=>{
    attempts++; if(attempts===1) throw new Error('Module fetch failed');
    return new Promise(resolve=>waiting.push(resolve));
  }});
  const flush=()=>new Promise(resolve=>setImmediate(resolve)); await flush();
  assert.ok(slots.every(slot=>slot.dataset.state==='error' && slot.getAttribute('aria-busy')==='false'));
  assert.ok(fallbacks.every(f=>f.hidden)); assert.ok(retries.every(button=>!button.hidden && !button.disabled));
  const click=()=>root.dispatch('click',{target:{closest:()=>retries[0]}});
  click(); click(); assert.equal(attempts,2);
  waiting.shift()({mountCharacters:()=>{throw new Error('WebGL unavailable');}}); await flush();
  assert.ok(statuses.every(status=>status.textContent.includes('WebGL 2')));
  assert.ok(retries.every(button=>!button.hidden && !button.disabled));
  const module={mountCharacters:()=>{mounts++; return{destroy(){destroyed++;}};}};
  click(); waiting.shift()(module); await flush(); assert.equal(mounts,1);
  click(); assert.equal(attempts,3);
  env.window.dispatch('pagehide'); assert.equal(destroyed,1);
  env.window.dispatch('pageshow',{persisted:true}); assert.equal(attempts,4);
  env.window.dispatch('pagehide'); waiting.shift()(module); await flush(); assert.equal(mounts,1);
  env.window.dispatch('pageshow',{persisted:true}); waiting.shift()(module); await flush(); assert.equal(mounts,2);
  entry.destroy(); entry.destroy(); assert.equal(destroyed,2); assert.equal(root.listeners.click.length,0);
  assert.equal(env.window.listeners.pageshow.length,0);
});
await test('繪本對話：隨機不連續重複、互斥、五秒收起、手動關閉及生命週期', async () => {
  const env = environment(); env.sandbox.Math = Object.assign(Object.create(Math), {random:() => 0});
  const unmountHome = (await env.evaluate('js/home.js')).mount();
  const root = env.element('.storybook');
  const speak = character => root.dispatch('character:speak',{detail:{character}});
  const santa = env.element('#santa-letter'), reindeer = env.element('#reindeer-letter');
  speak('santa');
  const first = env.element('#santa-dialogue').textContent; assert.equal(santa.hidden,false);
  speak('santa'); assert.notEqual(env.element('#santa-dialogue').textContent,first);
  speak('reindeer'); assert.equal(santa.hidden,true); assert.equal(reindeer.hidden,false);
  assert.equal(env.timeouts.size,1);
  const expire = [...env.timeouts.values()][0]; assert.equal(expire.delay,5000);
  env.timeouts.clear(); expire();
  const exit = [...env.timeouts.values()][0]; env.timeouts.clear(); exit(); assert.equal(reindeer.hidden,true);
  speak('santa'); santa.click();
  const manualExit = [...env.timeouts.values()].at(-1); env.timeouts.clear(); manualExit(); assert.equal(santa.hidden,true);
  speak('santa'); env.document.activeElement = santa; env.document.dispatch('keydown',{key:'Escape'});
  assert.equal(env.element('[data-model-slot="santa"]').getAttribute('aria-expanded'),'false');
  assert.equal(env.element('[data-model-slot="santa"]').focused,true);
  env.element('#replay-story').click(); assert.equal(reindeer.hidden,true);
  speak('santa'); unmountHome(); assert.equal(env.timeouts.size,0); assert.equal(santa.hidden,true);
  assert.equal(root.listeners['character:speak'].length,0);
  (await env.evaluate('js/home.js')).mount(); assert.equal(root.listeners['character:speak'].length,1);
});
await test('真實動畫：Santa 精確 1–4 秒、麋鹿原地舞步與後腳固定', async () => {
  const env = environment(); const THREE = await env.evaluate('vendor/three/build/three.module.js');
  const {GLTFLoader} = await env.evaluate('vendor/three/examples/jsm/loaders/GLTFLoader.js');
  const {sliceSantaDance,createReindeerDance,softenSantaLoop} = await env.evaluate('js/components/character-animation.js');
  const loader = new GLTFLoader(); loader.register(() => ({name:'TEST_TEXTURES',loadTexture:()=>Promise.resolve(new THREE.Texture())}));
  async function model(name) {
    const raw = await fs.readFile(path.join(project,`assets/models/${name}.glb`)); env.sandbox.ArrayBuffer = raw.buffer.constructor;
    return loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
  }
  const santa = await model('santa-dance'); const source = santa.animations[0], clip = sliceSantaDance(santa.animations);
  assert.equal(clip.duration,3); assert.equal(clip.userData.sourceFPS,24);
  assert.equal(clip.userData.startFrame,24); assert.equal(clip.userData.endFrame,96);
  assert.equal(clip.tracks.length,source.tracks.length);
  for (let i=0;i<clip.tracks.length;i++) {
    const track = clip.tracks[i], original = source.tracks[i];
    assert.equal(track.times[0],0); assert.equal(track.times.at(-1),3);
    assert.equal(track.getInterpolation(),original.getInterpolation());
    const a = track.createInterpolant(), b = original.createInterpolant();
    for (const t of [0,.123,1,1.5,2.72,3]) {
      const actual = Array.from(a.evaluate(t)), expected = Array.from(b.evaluate(t+1));
      assert.ok(actual.every((value,j)=>Math.abs(value-expected[j])<.00002),`${track.name} at ${t}`);
    }
  }
  assert.throws(()=>sliceSantaDance([]));
  const mixer = new THREE.AnimationMixer(santa.scene); const action = mixer.clipAction(clip).setLoop(THREE.LoopRepeat,Infinity).play();
  for (let i=0;i<1000;i++) { mixer.update(.016); assert.ok(action.time >= 0 && action.time < 3); }
  mixer.stopAllAction(); mixer.uncacheRoot(santa.scene);
  const target = new THREE.Object3D();
  const edgeClip = new THREE.AnimationClip('edge',3,[new THREE.NumberKeyframeTrack('.position[x]',[0,3],[1,4])]);
  const edgeMixer = new THREE.AnimationMixer(target), edgeAction=edgeMixer.clipAction(edgeClip).setLoop(THREE.LoopRepeat,Infinity).play();
  const loop = softenSantaLoop(edgeMixer,edgeAction,edgeClip);
  let previous=1, maxJump=0;
  for (let i=0;i<600;i++) {
    loop.update(.02); maxJump=Math.max(maxJump,Math.abs(target.position.x-previous)); previous=target.position.x;
    assert.ok(target.position.x >= 1 && target.position.x <=4); assert.ok(edgeAction.time>=0 && edgeAction.time<3);
  }
  assert.ok(maxJump<.55,`seam jump ${maxJump}`); assert.equal(edgeClip.duration,3);
  loop.destroy(); edgeMixer.stopAllAction(); edgeMixer.uncacheRoot(target);
  const deer = await model('reindeer'); const dance = createReindeerDance(deer.scene);
  assert.equal(dance.clip.name,'storybook:reindeer-dance'); assert.ok(!dance.clip.tracks.some(track=>track.name.endsWith('.scale')));
  assert.equal(deer.animations[0].name,'preset:quadruped:walk');
  for (const track of dance.clip.tracks) {
    const n=track.getValueSize(); assert.deepEqual(Array.from(track.values.slice(0,n)),Array.from(track.values.slice(-n)));
  }
  const dm = new THREE.AnimationMixer(deer.scene); dm.clipAction(dance.clip).setLoop(THREE.LoopRepeat,Infinity).play();
  const feet = dance.clip.userData.hindFeet.map(name=>deer.scene.getObjectByName(name));
  const front = deer.scene.getObjectByName('tripo0_Left_Limb_3');
  dm.setTime(0); deer.scene.updateMatrixWorld(true);
  const rest = feet.map(b=>b.getWorldPosition(new THREE.Vector3()));
  const start = front.getWorldPosition(new THREE.Vector3()); let lift = 0;
  const spine = deer.scene.getObjectByName('tripoSpine_1'); const xs = [];
  const frontFeet = ['Left','Right'].map(side=>deer.scene.getObjectByName(`tripo0_${side}_Limb_3`));
  const frontRest = frontFeet.map(b=>b.getWorldPosition(new THREE.Vector3()));
  for (let t=0;t<=3.1;t+=.05) {
    dm.setTime(t); deer.scene.updateMatrixWorld(true);
    feet.forEach((foot,i)=>assert.ok(foot.getWorldPosition(new THREE.Vector3()).distanceTo(rest[i])<.000001));
    lift = Math.max(lift,front.getWorldPosition(new THREE.Vector3()).y-start.y);
    xs.push(spine.getWorldPosition(new THREE.Vector3()).x);
    frontFeet.forEach((foot,i)=>{const p=foot.getWorldPosition(new THREE.Vector3());assert.ok(p.y>=frontRest[i].y-.00001,`hoof below ground ${p.y-frontRest[i].y}`);assert.ok(Math.abs(p.x-frontRest[i].x)<.002,`stance sliding ${p.x-frontRest[i].x}`);});
  }
  assert.ok(lift>.008 && lift<.04,`front hoof lift ${lift}`);
  assert.ok(Math.max(...xs)-Math.min(...xs)>.035,`body sway ${Math.max(...xs)-Math.min(...xs)}`);
  assert.equal(dance.clip.userData.swayRadians,.075);
  dm.setTime(3.55); deer.scene.updateMatrixWorld(true);
  const bounce = feet[0].getWorldPosition(new THREE.Vector3()).y-rest[0].y; assert.ok(bounce>.006 && bounce<.009);
  dm.stopAllAction(); dm.uncacheRoot(deer.scene);
  const {disposeModel}=await env.evaluate('js/components/characters-scene.js'); disposeModel(santa.scene); disposeModel(deer.scene);
});
await test('V5：遮罩對位與本機 SVG 資源、原生角色按鈕、移除舊控制列', async () => {
  const html=await fs.readFile(path.join(project,'index.html'),'utf8');
  const css=await fs.readFile(path.join(project,'css/home.css'),'utf8');
  assert.ok(!html.includes('id="santa-character"')); assert.ok(!html.includes('id="reindeer-character"'));
  assert.ok(!html.includes('data-model-action="play"')); assert.ok(!html.includes('data-model-action="reset"'));
  assert.equal((html.match(/<button[^>]*data-model-slot=/g)??[]).length,2);
  assert.equal((html.match(/class="christmas-letter /g)??[]).length,2);
  assert.ok(html.includes('href="/intro">Explore the Story')); assert.ok(html.includes('href="/wish">Make a Wish'));
  assert.ok(!css.includes('.speech-bubble'));
  for(const match of css.matchAll(/url\(['"]?([^)'"\s]+)['"]?\)/g)) {
    const file = localRef(match[1]);
    if (file) await fs.access(path.resolve(project,'css',file));
  }
  const masks=JSON.parse(await fs.readFile(path.join(project,'docs/STORYBOOK-MASKS.json'),'utf8'));
  assert.equal(Object.keys(masks).length,6);
  for(const [name,item] of Object.entries(masks)) {
    const png=await fs.readFile(path.join(project,'images/storybook',`${name}.png`));
    assert.equal(png.readUInt32BE(16),item.size[0]); assert.equal(png.readUInt32BE(20),item.size[1]);
    const svg=await fs.readFile(path.join(project,item.mask),'utf8');
    assert.ok(svg.includes(`viewBox="0 0 ${item.size[0]} ${item.size[1]}"`));
    assert.ok(svg.includes(`preserveAspectRatio="${item.preserveAspectRatio}"`),'Mask must match the image object-fit and object-position');
    assert.equal(item.preserveAspectRatio,name==='03_pine_trees'?'xMidYMax meet':name==='06_clouds'?'xMidYMid meet':'none');
    for(const polygon of [...item.polygons,...(item.holes??[])]) for(const [x,y] of polygon) assert.ok(x>=0&&x<=item.size[0]&&y>=0&&y<=item.size[1]);
    await fs.access(path.join(project,item.mask));
  }
});
await test('最終紙雕清理：新素材完整性、單一村落、三種樹尺寸及來源殘片遮罩', async () => {
  const html=await fs.readFile(path.join(project,'index.html'),'utf8');
  const css=await fs.readFile(path.join(project,'css/home.css'),'utf8');
  const assets=JSON.parse(await fs.readFile(path.join(project,'docs/STORYBOOK-CLEAN-ASSETS.json'),'utf8'));
  for (const item of Object.values(assets)) {
    const bytes=await fs.readFile(path.join(project,item.path));
    assert.equal(createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.equal(bytes.length,item.bytes);
  }
  // 首頁與 Game 頁的紙雕改為 SVG；原始 PNG 只留作素材，頁面不再載入。
  const gameHtml=await fs.readFile(path.join(project,'game.html'),'utf8');
  const homeScene=await fs.readFile(path.join(project,'js/components/home-scene.js'),'utf8');
  const gameScene=await fs.readFile(path.join(project,'js/components/game-scene.js'),'utf8');
  for (const page of [html,gameHtml]) assert.ok(!/images\/(storybook|games\/hero)\//.test(page),'Paper scenes must not load raster art');
  assert.ok(html.includes('data-title-art')); assert.ok((await fs.readFile(path.join(project, 'src/pages/Home.jsx'), 'utf8')).includes("import('../../js/home-scene.js')"));
  // 兩頁都是無樹的切面雪山，但 Game 用自己的配色與排列，背景不重複。
  const peaks=homeScene.match(/function mountains\(parent\) \{[\s\S]*?\n\}/)?.[0];
  const gamePeaks=gameScene.match(/function mountains\(parent\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(peaks?.includes('facetedPeak(parent')&&gamePeaks?.includes('PEAK_TONES')); assert.ok(!peaks.includes('pine(')&&!gamePeaks.includes('pine('));
  const peakAt=source=>[...source.matchAll(/facetedPeak\(parent, (\d+)/g)].map(match=>match[1]).join(); assert.notEqual(peakAt(peaks),peakAt(gamePeaks));
  // 按鈕與信紙的紙雕只是底圖：連結與文字仍是真實 HTML，底圖不可攔截點擊所需的語意。
  assert.ok(/<a class="paper-button" href="\/intro">Explore the Story/.test(html)); assert.ok(/<a class="paper-button cream" href="\/wish">Make a Wish/.test(html));
  assert.ok(html.includes('聖誕老人的小信')&&html.includes('麋鹿的小信')); assert.ok(homeScene.includes('buttonArt(')&&homeScene.includes('airmailLetter('));
  assert.ok(css.includes('.paper-button:hover')&&css.includes('.paper-button:active')&&css.includes('.paper-button:focus-visible'));
  assert.ok((await fs.readFile(path.join(project, 'src/components/SiteHeader/SiteHeader.jsx'), 'utf8')).includes("Holy Moly! It's Christmas!"), 'The one header says it on every page');
  for (const page of ['index.html', 'intro.html', 'game.html', 'wish.html', 'vending.html', 'santa.html']) { const text = (await fs.readFile(path.join(project, page), 'utf8')); assert.ok(!/HANDMADE/.test(text), page); }
  assert.ok(homeScene.includes('mountTagline(') && html.includes('data-tagline-art'));
  // 遊戲框只是外圍裝飾：不擋點擊，也不能改動面板內距。
  const gameCss=await fs.readFile(path.join(project,'css/game.css'),'utf8');
  assert.ok(/\.game-frame > \.art-layer \{[^}]*pointer-events: none/.test(gameCss)); assert.ok((await fs.readFile(path.join(project,'js/game.js'),'utf8')).includes('mountGameFrames(...frames)'));
  // 舞台雪堆要蓋在 3D 畫布前方，才有角色站在雪堆後的層次。
  assert.ok(+css.match(/\.home-bank \{ z-index: (\d+)/)[1]>+css.match(/\.characters-canvas \{[^}]*?z-index: (\d+)/)[1]);
  const homeLayers=[...homeScene.matchAll(/popLayer\(stage, '[^']+', '([^']+)'/g)].map(match=>match[1].split(' ')[0]);
  const gameLayers=[...gameScene.matchAll(/popLayer\(hero, '[^']+', '([^']+)'/g)].map(match=>match[1].split(' ')[0]);
  assert.ok(homeLayers.length>=9); assert.ok(gameLayers.length>=8);
  for (const layer of new Set(homeLayers)) assert.ok(css.includes(`.${layer}`),layer);
  assert.ok(homeScene.includes('home-near-left')&&homeScene.includes('home-village-left'),'Left side carries its own village and near scenery');
  assert.ok(css.includes('.storybook.is-opening .pop { animation: pop-up'));
  assert.ok((await fs.readFile(path.join(project,'css/shared.css'),'utf8')).includes('@keyframes pop-up'));
  const masks=JSON.parse(await fs.readFile(path.join(project,'docs/STORYBOOK-MASKS.json'),'utf8'));
  const inside=(polygon,x,y)=>polygon.reduce((hit,[ax,ay],i)=>{
    const [bx,by]=polygon[(i+1)%polygon.length];
    return ((ay>y)!==(by>y))&&(x<(bx-ax)*(y-ay)/(by-ay)+ax)?!hit:hit;
  },false);
  const keeps=(name,x,y)=>{
    const item=masks[name];
    return item.polygons.some(p=>inside(p,x,y))&&!(item.holes??[]).some(p=>inside(p,x,y));
  };
  assert.equal(keeps('07_small_snowbanks',40,60),false,'Remove the cut neighbouring berry fragment');
  assert.equal(keeps('07_small_snowbanks',151,30),true,'Preserve the snowbank and cream border');
});
await test('Wish：提供的 GLB／PNG 副本完整、樹旋轉外框與四尺寸視野', async () => {
  const manifest=JSON.parse(await fs.readFile(path.join(project,'docs/WISH-ASSETS.json'),'utf8'));
  for (const entry of manifest.assets) {
    const data=await fs.readFile(path.join(project,entry.file));
    assert.equal(createHash('sha256').update(data).digest('hex'),entry.sha256);
  }
  const env=environment();
  const THREE=await env.evaluate('vendor/three/build/three.module.js');
  const {GLTFLoader}=await env.evaluate('vendor/three/examples/jsm/loaders/GLTFLoader.js');
  const {treeFit}=await env.evaluate('js/components/wish-layout.js');
  const loader=new GLTFLoader();loader.register(()=>({name:'TEST_TEXTURES',loadTexture:()=>Promise.resolve(new THREE.Texture())}));
  const data=await fs.readFile(path.join(project,'assets/models/wish-tree.glb'));env.sandbox.ArrayBuffer=data.buffer.constructor;
  const tree=await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
  assert.equal(tree.animations.length,0);
  const box=new THREE.Box3().setFromObject(tree.scene),center=box.getCenter(new THREE.Vector3());
  let radius=0;const vertices=[];tree.scene.updateMatrixWorld(true);
  tree.scene.traverse(n=>{if(n.isMesh){for(let i=0;i<n.geometry.attributes.position.count;i++){
    const v=new THREE.Vector3().fromBufferAttribute(n.geometry.attributes.position,i).applyMatrix4(n.matrixWorld).sub(center);
    radius=Math.max(radius,Math.hypot(v.x,v.z));vertices.push(v);
  }}});
  const h=box.max.y-box.min.y;assert.ok(h>.97&&h<.99);assert.ok(radius>.3&&radius<.5);
  for (const zone of [{left:530,width:840,height:690},{left:390,width:580,height:710},{left:300,width:430,height:685},{left:16,width:350,height:520}]) {
    const fit=treeFit(zone,{height:h,radius});
    assert.ok(fit.height<=zone.height);assert.ok(radius*2*fit.scale*100<=zone.width);
    for(const angle of [0,Math.PI/4,Math.PI/2,Math.PI,Math.PI*1.7])for(const v of vertices.filter((_,i)=>i%32===0)){
      const x=(v.x*Math.cos(angle)+v.z*Math.sin(angle))*fit.scale*100;
      assert.ok(Math.abs(x)<zone.width/2,'Any rotation must fit without cropping');
    }
  }
});
await test('Wish：精靈真實走路與舞蹈、原地化保留垂直運動、巡邏停止與手勢分流', async () => {
  const env=environment();const THREE=await env.evaluate('vendor/three/build/three.module.js');
  const {GLTFLoader}=await env.evaluate('vendor/three/examples/jsm/loaders/GLTFLoader.js');
  const {inPlaceClip,horizontalIntent}=await env.evaluate('js/components/wish-layout.js');
  const loader=new GLTFLoader();loader.register(()=>({name:'TEST_TEXTURES',loadTexture:()=>Promise.resolve(new THREE.Texture())}));
  const data=await fs.readFile(path.join(project,'assets/models/wish-elf.glb'));env.sandbox.ArrayBuffer=data.buffer.constructor;
  const elf=await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
  let bones=0;elf.scene.traverse(n=>{if(n.isBone)bones++;});assert.ok(bones>=60);
  for(const name of ['walk','dance_03','dance_04','dance_05']){
    const source=elf.animations.find(c=>c.name===name);assert.ok(source);
    const before=source.tracks.map(t=>Array.from(t.values));const clip=inPlaceClip(source);
    const root=clip.tracks.find(t=>/Hips\.position$/.test(t.name));assert.ok(root);
    for(let i=0;i<root.values.length;i+=3){assert.equal(root.values[i],root.values[0]);assert.equal(root.values[i+2],root.values[2]);}
    const original=source.tracks.find(t=>t.name===root.name);
    for(let i=1;i<root.values.length;i+=3)assert.equal(root.values[i],original.values[i]);
    source.tracks.forEach((t,i)=>assert.deepEqual(Array.from(t.values),before[i],'Do not mutate original clip'));
    const mixer=new THREE.AnimationMixer(elf.scene);mixer.clipAction(clip).play();
    for(const t of [0,.5,1,2]){mixer.setTime(t);elf.scene.updateMatrixWorld(true);elf.scene.traverse(n=>{if(n.isSkinnedMesh){n.skeleton.update();n.computeBoundingBox();}});const b=new THREE.Box3().setFromObject(elf.scene);assert.ok(Number.isFinite(b.min.y));assert.ok(b.max.y-b.min.y<1.3);}
    mixer.stopAllAction();mixer.uncacheRoot(elf.scene);
  }
  assert.equal(horizontalIntent(30,3),'rotate');assert.equal(horizontalIntent(3,30),'scroll');assert.equal(horizontalIntent(2,1),'pending');
});
await test('Wish 投遞：真實襪口 contain 座標與連續弧線端點',async()=>{
  const env=environment();const {stockingMouth,deliveryPath}=await env.evaluate('js/components/wish-delivery-path.js');
  for(const rect of [{left:60,top:500,width:400,height:200},{left:20,top:610,width:230,height:173},{left:100,top:600,width:180,height:250}]){
    const m=stockingMouth(rect),s=Math.min(rect.width/240,rect.height/340);
    assert.equal(m.x,m.left+151*s);assert.equal(m.y,m.top+100*s);
    assert.ok(m.x>=rect.left&&m.x<=rect.left+rect.width);assert.ok(m.y>=rect.top&&m.y<=rect.top+rect.height);
    const start={x:rect.left+120,y:rect.top-240},frames=deliveryPath(start,m);
    assert.equal(frames[0].transform,'translate3d(0px,0px,0) rotate(0deg) scale(1)');
    const end=frames.at(-1).transform.match(/translate3d\(([^p]+)px,([^p]+)px,0\)/);
    assert.ok(Math.abs(Number(end[1])-(m.x-start.x))<1e-9);assert.ok(Math.abs(Number(end[2])-(m.y-start.y))<1e-9);
    assert.ok(frames.every(f=>!f.transform.includes('NaN')));assert.equal(frames.at(-1).offset,1);
    assert.ok(frames.every(f=>f.opacity===undefined),'Never fade away before the envelope reaches the cuff');
  }
});
async function deliveryFixture(reduced=false){
  const env=environment(),queue=[],observers=[];let n=0;
  const decorate=node=>{
    node.style.setProperty=(key,value)=>{node.style[key]=value;};
    node.removeAttribute=key=>{delete node.attributes[key];};
    node.decode=()=>Promise.resolve();
    node.querySelectorAll=()=>[];
    node.animate=(frames,options)=>{
      let resolve,reject;const a={node,frames,options,pending:true,finished:new Promise((yes,no)=>{resolve=yes;reject=no;}),finish(){if(a.pending){a.pending=false;resolve();}},cancel(){if(a.pending){a.pending=false;reject(new env.sandbox.DOMException('cancelled','AbortError'));}}};queue.push(a);return a;
    };return node;
  };
  const make=()=>decorate(env.element(`delivery-node-${n++}`));env.sandbox.document.createElement=make;
  env.sandbox.DOMException=class extends Error{constructor(message,name){super(message);this.name=name;}};env.sandbox.getComputedStyle=()=>({padding:'16px'});env.sandbox.innerHeight=900;
  env.sandbox.ResizeObserver=class{constructor(callback){this.callback=callback;observers.push(this);}observe(){}disconnect(){this.disconnected=true;}};
  const media=make();media.matches=reduced;env.sandbox.window.matchMedia=()=>media;
  const root=make();root.clientLeft=root.clientTop=6;root.getBoundingClientRect=()=>({left:20,top:80,width:1400,height:790});
  const ids=new Map();const get=s=>{if(!ids.has(s))ids.set(s,make());return ids.get(s);};root.querySelector=get;
  const form=get('#wish-form'),image=get('.stocking-station img'),receipt=get('#delivery-receipt');
  form.offsetWidth=400;form.offsetHeight=430;form.getBoundingClientRect=()=>({left:70,top:160,width:400,height:430});
  image.rect={left:100,top:620,width:300,height:200,bottom:820};image.getBoundingClientRect=()=>image.rect;
  const fields=[get('#nickname'),get('#wish-content')];fields[0].value='小雪';fields[1].value='平安的聖誕節';
  const button=make();form.querySelectorAll=s=>s==='input,textarea'?fields:s==='input,textarea,button'?[...fields,button]:[];
  form.cloneNode=()=>{const copy=make(),inputs=[make(),make()];copy.querySelectorAll=s=>s==='input,textarea'?inputs:[];return copy;};
  form.reset=()=>fields.forEach(field=>field.value='');receipt.hidden=true;
  const {createWishDelivery}=await env.evaluate('js/components/wish-delivery.js');const controller=createWishDelivery(root);
  const flush=async()=>{for(let i=0;i<15;i++)await Promise.resolve();};
  return {env,root,form,fields,button,image,receipt,controller,queue,observers,get,flush,finish:()=>queue.filter(a=>a.pending).forEach(a=>a.finish())};
}
await test('Wish 投遞：折信→飛行→真實儲存順序、重複送出鎖與成功後再寫',async()=>{
  const f=await deliveryFixture();let commits=0,confirm;const save=new Promise(resolve=>{confirm=resolve;});
  const pending=f.controller.run(()=>{commits++;return save;});await f.flush();
  assert.equal(f.root.dataset.deliveryState,'folding');assert.ok(f.form.inert);assert.equal(commits,0);
  assert.equal(await f.controller.run(()=>{throw Error('duplicate');}),null);
  assert.ok(f.queue.some(a=>a.frames.some(k=>/rotateX\(180deg\)/.test(k.transform??''))),'Bottom has a real hinge');
  assert.ok(f.queue.some(a=>a.frames.some(k=>/rotateX\(-180deg\)/.test(k.transform??''))),'Top third folds down over it');
  f.finish();await f.flush();assert.equal(f.root.dataset.deliveryState,'flying');assert.equal(commits,0);
  f.finish();await f.flush();assert.equal(f.root.dataset.deliveryState,'saving');assert.equal(commits,1);assert.ok(f.get('.stocking-station').classList.contains('is-catching'),'The stocking swings as the letter lands');assert.equal(f.receipt.hidden,true);
  assert.equal(f.get('#delivery-snowflake').hidden,false);assert.equal(f.button.disabled,true);
  confirm({id:'real-save'});assert.equal((await pending).id,'real-save');
  assert.equal(f.root.dataset.deliveryState,'success');assert.equal(f.receipt.hidden,false);assert.equal(f.form.inert,false);assert.equal(f.button.disabled,false);
  assert.ok(f.get('#receipt-title').focused);assert.ok(f.queue.every(a=>!a.pending));
  f.get('#wish-again').click();assert.equal(f.root.dataset.deliveryState,'idle');assert.equal(f.receipt.hidden,true);assert.equal(f.fields[0].value,'');
  f.controller.destroy();
});
await test('Wish 投遞：儲存失敗、減少動態、尺寸改變及離頁取消保留輸入',async()=>{
  const broken=await deliveryFixture();let imageWrites=0;const create=broken.env.sandbox.document.createElement;
  broken.env.sandbox.document.createElement=(...args)=>{const node=create(...args);node.decode=()=>Promise.reject(Error('image decode'));return node;};
  await assert.rejects(broken.controller.run(()=>{imageWrites++;}),/image decode/);
  assert.equal(imageWrites,0);assert.equal(broken.form.inert,false);assert.equal(broken.controller.busy,false);assert.equal(broken.fields[1].value,'平安的聖誕節');broken.controller.destroy();
  const reduced=await deliveryFixture(true);let committed=0;
  await assert.rejects(reduced.controller.run(()=>{throw Error('quota');}),/quota/);
  assert.equal(reduced.queue.length,0);assert.equal(reduced.root.dataset.deliveryState,'error');assert.equal(reduced.receipt.hidden,true);assert.equal(reduced.fields[1].value,'平安的聖誕節');
  await reduced.controller.run(()=>{committed++;return {id:'local'};});assert.equal(committed,1);assert.equal(reduced.receipt.hidden,false);reduced.controller.destroy();
  const f=await deliveryFixture();let writes=0;const pending=f.controller.run(()=>{writes++;});await f.flush();
  f.image.rect={...f.image.rect,left:120};f.observers[0].callback();await assert.rejects(pending,e=>e.name==='AbortError');
  assert.equal(writes,0);assert.equal(f.form.inert,false);assert.equal(f.fields[1].value,'平安的聖誕節');assert.equal(f.receipt.hidden,true);assert.ok(f.observers[0].disconnected);
  const second=f.controller.run(()=>{writes++;});await f.flush();f.controller.destroy();await assert.rejects(second,e=>e.name==='AbortError');assert.equal(writes,0);
});
await test('Santa 分頁模型與頭部追蹤：兩份模型頭頸骨都存在、角度上限、平滑、觸控與減少動態不追蹤', async () => {
  for (const name of ['santa-new', 'santa-dance']) {
    const glb = await fs.readFile(path.join(project, `assets/models/${name}.glb`));
    const data = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)).trim());
    const joints = data.skins[0].joints.map(index => data.nodes[index].name);
    assert.ok(joints.includes('mixamorig:Head') && joints.includes('mixamorig:Neck'), name);
    if (name === 'santa-new') assert.ok(glb.length < 2_000_000, 'compressed Santa stays under 2MB');
  }
  const env = environment();
  const THREE = await env.evaluate('vendor/three/build/three.module.js');
  const { createHeadTracker } = await env.evaluate('js/components/santa-head.js');
  function rig(pointerFine = true, reduced = false) {
    const listeners = {};
    Object.assign(env.window, { innerWidth: 1200, innerHeight: 800,
      addEventListener: (type, callback) => { listeners[type] = callback; }, removeEventListener: type => { delete listeners[type]; },
      matchMedia: query => ({ matches: query.includes('reduced') ? reduced : pointerFine, addEventListener() {}, removeEventListener() {} }) });
    const model = new THREE.Group(), neck = new THREE.Bone(), head = new THREE.Bone();
    neck.name = 'mixamorigNeck'; head.name = 'mixamorigHead'; neck.add(head); model.add(neck);
    const anchor = { getBoundingClientRect: () => ({ left: 500, top: 100, width: 200, height: 300 }) };
    const tracker = createHeadTracker(model, anchor);
    const frame = delta => { neck.quaternion.identity(); head.quaternion.identity(); model.updateMatrixWorld(true); return tracker.update(delta); };
    return { listeners, neck, head, tracker, frame };
  }
  const mouse = rig();
  mouse.listeners.pointermove({ pointerType: 'mouse', clientX: -5000, clientY: 5000 });
  assert.equal(mouse.frame(1 / 60), true); const early = mouse.head.quaternion.angleTo(new THREE.Quaternion());
  for (let i = 0; i < 240; i++) mouse.frame(1 / 60);
  const settled = mouse.head.quaternion.angleTo(new THREE.Quaternion()) + mouse.neck.quaternion.angleTo(new THREE.Quaternion());
  assert.ok(early < settled / 4, 'head eases toward the target'); assert.ok(settled > .3 && settled < .5, `total turn ${settled}`);
  assert.equal(mouse.frame(1 / 60), false); mouse.tracker.destroy(); assert.equal(mouse.listeners.pointermove, undefined);
  for (const [fine, reduced, pointerType] of [[true, false, 'touch'], [false, false, 'mouse'], [true, true, 'mouse']]) {
    const still = rig(fine, reduced);
    still.listeners.pointermove({ pointerType, clientX: -5000, clientY: 5000 });
    for (let i = 0; i < 60; i++) still.frame(1 / 60);
    assert.equal(still.head.quaternion.angleTo(new THREE.Quaternion()), 0);
    still.tracker.destroy();
  }
  const deerScene = await fs.readFile(path.join(project, 'js/components/characters-scene.js'), 'utf8');
  const deerData = JSON.parse((await fs.readFile(path.join(project, 'assets/models/reindeer-web.glb'))).toString('utf8', 20, 20 + (await fs.readFile(path.join(project, 'assets/models/reindeer-web.glb'))).readUInt32LE(12)).trim());
  assert.ok(deerScene.includes("neckBone: 'tripoHead_1'") && deerScene.includes("headBone: 'tripoHead_2'"), 'The reindeer follows the mouse too');
  for (const bone of ['tripo::Head_1', 'tripo::Head_2']) assert.ok(deerData.nodes.some(node => node.name === bone), bone);
  const deerRig = new THREE.Group(), deerNeck = new THREE.Bone(), deerHead = new THREE.Bone(); deerNeck.name = 'tripoHead_1'; deerHead.name = 'tripoHead_2'; deerNeck.add(deerHead); deerRig.add(deerNeck);
  env.window.addEventListener = (type, callback) => { if (type === 'pointermove') env.window.deerMove = callback; };
  env.window.matchMedia = query => ({ matches: !query.includes('reduced'), addEventListener() {}, removeEventListener() {} });
  const deerTracker = createHeadTracker(deerRig, { getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }) }, { neckBone: 'tripoHead_1', headBone: 'tripoHead_2', maxYaw: .34, maxPitch: .12, unanimated: true });
  env.window.deerMove({ pointerType: 'mouse', clientX: -5000, clientY: 0 });
  for (let i = 0; i < 600; i++) deerTracker.update(1 / 60);
  const deerTurn = deerHead.quaternion.angleTo(new THREE.Quaternion()) + deerNeck.quaternion.angleTo(new THREE.Quaternion());
  assert.ok(deerTurn > .25 && deerTurn < .4, `Bones without animation must not pile up the turn: ${deerTurn}`);
  deerTracker.destroy();
});

await test('畫室畫紙（12/17）：背後東西的線畫在前面東西下面（磚縫在襪子後、拐杖斜紋在手後、彩帶在小球後），沒有多出來的線；手機點在小塊旁邊也算點到', async () => {
  const { PAGES } = await import(pathToFileURL(path.join(project, 'js/data/coloring-pages.js')).href);
  const studio = await fs.readFile(path.join(project, 'src/components/Studio/Studio.jsx'), 'utf8'), lines = await fs.readFile(path.join(project, 'js/components/hand-line.js'), 'utf8');
  for (const [id, page] of Object.entries(PAGES)) {
    assert.equal(page.parts.length, page.colours.length, `${id}: one colour for each part`);
    assert.ok((page.under ?? []).every(([after, d]) => Number.isInteger(after) && after >= 0 && after < page.parts.length && /^M/.test(d)), `${id}: each under-line follows a part`);
  }
  assert.ok(!PAGES.stocking.ink.join().includes('M30 186H92') && PAGES.stocking.under.some(([after, d]) => after === 4 && d.includes('M30 186H92')), 'The bricks lie behind the stockings');
  assert.ok(!PAGES.tree.ink.includes('M0 296H300') && !PAGES.gingerbread.ink.join().includes('M154 204H180'), 'No line across the tree\'s foot, no stray line on the gingerbread house');
  assert.ok(lines.includes("under: (page.under ?? []).map(([after, d]) => [after, waver(d)])") && studio.includes('shapes.under.filter(([after]) => after === i)') && studio.includes('(page.under ?? []).filter(([after]) => after === i)'), 'The sheet and the little copies both draw the under-lines in their place');
  assert.ok(studio.includes("kind = event.nativeEvent?.pointerType") && studio.includes('if (box.width * box.height >= 400) return;'), 'A finger beside a small part takes it; a mouse takes what it is over');
});

console.log(`\n${results.length} test groups passed.`);
