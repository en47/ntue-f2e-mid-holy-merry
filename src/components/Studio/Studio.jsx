// 畫室 Santa's Little Art Workshop, in React (docs/STUDIO-REACT.md): a thing from the vending machine as a coloring page
// (data/coloring-pages.js) on a thick cream sheet. A part tapped is ringed with a dashed line that runs slowly round it,
// and the crayon picked next colours it; a crayon picked first stands up out of the tin and colours every part tapped at
// once (tapped again it goes back). Swatch cards colour the whole sheet, stickers are picked up and pressed on (and torn
// off with a tap), undo and redo go a step at a time, 重新上色 starts over. Every thing from the machine is a new sheet,
// kept in this browser as a work of its own once anything is on it (services/vending-works.js); 我的作品 opens the album
// of every work, to go on with one, let one go (asked twice) or begin a new sheet. 完成 folds the tools away, stamps the
// sheet and brings up a card to save it as a picture, go on with it or go back to the market.
//
// The market (js/vending.js) opens and closes it through mountStudio.jsx, as it did the old workshop. The paper (walls,
// tools, crayons) is cut once into pictures by paper-art.js (PaperArt); boxes of words get their paper from
// cabin-paper.js, which watches the whole page, so they keep its class names (shop-note, color-tool, shop-card …).
import { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import PaperArt from '../PaperArt.jsx';
import { holly, shape } from '../../../js/components/paper-art.js';
import { star } from '../../../js/components/paper-props.js';
import { speckPicture, waveredPage } from '../../../js/components/hand-line.js';
import { STICKER_ART, albumPage, albumRibbon, albumSpread, bookmark, crayon, cross, doorSign, emptyAlbum, eraser, frame, goBack, keepIt, pencil, peg, photoCorners, query, rosette, roomBulbs, seal, stickerSheet, table, token, tray, twine, wall, washi, windowArt } from '../../../js/components/vending-workshop-art.js';
import { titleGlyphs } from '../../../js/data/title-glyphs.js';
import { PAGES } from '../../../js/data/coloring-pages.js';
import { CRAYONS, ITEMS, VENDING } from '../../../js/data/vending.js';
import { savePicture } from '../../../js/services/save-picture.js';
import { BLANK, MOST, STICKERS, dropWork, keepWork, mergeWorks, newKey, presetFills, readWorks, touched, writeWorks } from '../../../js/services/vending-works.js';
import { worksCloud } from '../../../js/services/works-cloud.js';

// The sheet is 340 × 440: the drawing's own 300 × 360 box 20 in from the top and the sides, the stamp in the margin below.
const SHEET = [340, 440], AT = 20, INK = '#5b3d2e', SWATCH = ['#b03f37', '#3f6653', '#e2b65a', '#f4ead3'];
const PARTS = Object.fromEntries(ITEMS.map(({ id }) => [id, PAGES[id].parts.length]));
const SAMPLE = 'snowman', TAPES = ['#e2aaa3', '#9db59a', '#9fbdd2', '#e2b65a'];
// How each piece of paper is cut (paper-art.js); kept here so a drawing is cut once, not on every render.
const ROOM = { paper: { scale: .9, grain: .45, shadow: .2 }, eager: true }, BARE = { paper: null, eager: true };
const SMALL = { paper: { scale: .3, grain: .5, shadow: .3 }, eager: true }, THING = { paper: { scale: .45, grain: .45, shadow: .3, rim: '#f7efe2' }, eager: true };
const TIN = { paper: { scale: .4, grain: .45, shadow: .3 }, eager: true }, TIN_FRONT = { paper: { scale: .4, grain: .45, shadow: .2 }, eager: true };
const SHEET_PAPER = { paper: { scale: .6, grain: .5, shadow: .26 }, eager: true }, TRAY = { paper: { scale: .4, grain: .3, shadow: .22 }, eager: true };
const STICKER = { paper: { scale: .2, grain: .4, shadow: .3 }, eager: true }, SPARK = { paper: { scale: .15, grain: .4, shadow: .2 }, eager: true };
const CHIPS = { paper: { scale: .2, grain: .45, shadow: .25 }, eager: true }, BOOK = { paper: { scale: .7, grain: .45, shadow: .25, rim: '#f7efe2' }, eager: true };
const UNDO = token(1), REDO = token(-1), CRAYON_ART = CRAYONS.map(([fill]) => crayon(fill)), WASHI = Object.fromEntries([...TAPES, '#9fbdd2', '#e2aaa3'].map(fill => [fill, washi(fill)]));
const sheetPaper = g => {
  shape('rect', { x: 6, y: 6, width: 328, height: 428, rx: 3, fill: BLANK }, g);
  shape('path', { d: 'M24 -4L92 2 88 26 20 20Z', fill: '#d8c19a', opacity: .78 }, g);
  shape('path', { d: 'M250 2L318 -6 322 18 254 26Z', fill: '#c9a3a0', opacity: .72 }, g);
};
// The tin, two tiers like a big box of crayons: its dark inside, a ledge between the rows, its green front.
const tinInside = g => { shape('rect', { x: 6, y: 12, width: 308, height: 116, rx: 10, fill: '#243b34' }, g); };
const tinLedge = g => { shape('rect', { x: 6, y: 60, width: 308, height: 18, fill: '#36564c' }, g); shape('path', { d: 'M14 66H306', stroke: '#e0b04f', 'stroke-width': 1.8 }, g); };
const tinFront = g => {
  shape('rect', { x: 6, y: 94, width: 308, height: 34, rx: 8, fill: '#3f6653' }, g);
  shape('rect', { x: 13, y: 100, width: 294, height: 22, rx: 4, fill: 'none', stroke: '#e0b04f', 'stroke-width': 2 }, g);
  for (const x of [34, 286]) star(g, x, 111, 6.5, '#e0b04f'); holly(g, 160, 108, .3);
};
const CARDS = Object.fromEntries(VENDING.cards.map(([key]) => [key, g => {
  shape('rect', { x: 1, y: 1, width: 102, height: 26, rx: 5, fill: '#d9c3a0' }, g);
  presetFills(SWATCH, key).forEach((fill, i) => shape('rect', { x: 4 + i * 25, y: 4, width: 21, height: 20, rx: 4, fill, stroke: '#7a5a48', 'stroke-width': 1.4, 'stroke-opacity': .55 }, g));
}]));
const day = at => { const date = new Date(at); return `${date.getMonth() + 1}/${date.getDate()}`; };
const blankOf = id => ({ fills: PAGES[id].parts.map(() => BLANK), stickers: [] });
const copy = sheet => ({ fills: [...sheet.fills], stickers: sheet.stickers.map(each => [...each]) });
const storage = (() => { try { return globalThis.localStorage ?? null; } catch { return null; } })();
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = () => matchMedia('(min-width: 900px)').matches;
let count = 0;

// A sticker's paper drawing (vending-workshop-art.js draws into a group), drawn once into its own group.
function StickerArt({ kind, ...rest }) {
  const group = useRef(null);
  useEffect(() => { const node = group.current; STICKER_ART[kind](node); return () => node.replaceChildren(); }, [kind]);
  return <g ref={group} {...rest} />;
}
// A work in little (on 我的作品, in the album): each part filled and edged in turn, the ink, its stickers, a gold star once
// it is finished.
function Mini({ item, work, className }) {
  const page = PAGES[item];
  return (
    <svg viewBox="0 0 300 360" className={className} aria-hidden="true">
      {page.parts.map((d, i) => [<path key={`f${i}`} d={d} fill={work?.fills[i] ?? BLANK} />, <path key={`e${i}`} d={d} fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />,
        ...(page.under ?? []).filter(([after]) => after === i).map(([, line], n) => <path key={`u${i}-${n}`} d={line} fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />)])}
      <g fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round">{page.ink.map((d, i) => <path key={i} d={d} fill={d.endsWith('Z') ? INK : undefined} />)}</g>
      {(work?.stickers ?? []).map(([kind, x, y, turn], i) => <StickerArt key={i} kind={kind} transform={`translate(${x} ${y}) rotate(${turn}) scale(1.3)`} />)}
      {work?.finished && <StickerArt kind="star" transform="translate(262 324) scale(1.9)" />}
    </svg>
  );
}
// The dashed ring round what shows of part `index`: its own edge and the edges of anything lying over it, cut to what
// shows; it runs slowly round (CSS). `kind` is the ring of the part picked or, fainter, of the part under a mouse.
function Ring({ id, shapes, index, kind }) {
  if (index == null) return null;
  const d = shapes.parts[index], over = shapes.parts.slice(index + 1), mask = `${id}-${kind}`;
  return (
    <>
      <mask id={mask} maskUnits="userSpaceOnUse" x={-30} y={-30} width={360} height={420}>
        <path d={d} fill="#fff" stroke="#fff" strokeWidth={14} />
        {over.map((each, i) => <path key={i} d={each} fill="#000" />)}
      </mask>
      <g className={`studio-${kind}`} mask={`url(#${mask})`} pointerEvents="none">
        <path d={d} className="pick-wash" />
        {['pick-under', 'pick-ants'].map(line => [d, ...over].map((each, i) => <path key={`${line}${i}`} d={each} className={line} />))}
      </g>
    </>
  );
}
// The ink stamp pressed once it is done, in the sheet's bottom margin like a photo's caption: a postmark-like frame with
// "Merry Christmas" in the Home title's letters (paths, so a saved picture needs no font), in red ink that took unevenly.
// Beside it, written by hand, what it is and the day (drawn again onto the saved picture, which has no fonts of its own).
const CAPTION = [AT + 6, 414];
function Stamp({ id, caption }) {
  return (
    <>
      <text className="color-caption" x={CAPTION[0]} y={CAPTION[1]} fontSize={17} fill={INK} fillOpacity={.85}>{caption}</text>
      <g className="color-stamp" transform="translate(276 406) rotate(-6) scale(.74)">
        <rect x={-58} y={-26} width={116} height={52} rx={9} fill="none" stroke="#b5443c" strokeWidth={2.6} opacity={.86} />
        <rect x={-53} y={-21} width={106} height={42} rx={6} fill="none" stroke="#b5443c" strokeWidth={1} opacity={.6} />
        <g transform="translate(-47 -20) scale(.124)" fill="#b5443c" opacity={.88}>{titleGlyphs.map(({ d }, i) => <path key={i} d={d} />)}</g>
        <rect x={-60} y={-28} width={120} height={56} fill={`url(#${id}-specks)`} pointerEvents="none" />
      </g>
    </>
  );
}

export default function Studio({ ref, sound = null, onBack = () => {}, photoHost = document.body }) {
  const id = useRef(null); id.current ??= `studio-${++count}`;
  const [works, setWorks] = useState(() => readWorks(storage, PARTS));
  const [item, setItem] = useState(null);
  const [sheet, setSheet] = useState({ fills: [], stickers: [] });
  const [finished, setFinished] = useState(false);
  const [steps, setSteps] = useState({ done: [], undone: [] });
  const [current, setCurrent] = useState({ key: null });
  const [picked, setPicked] = useState(null), [hover, setHover] = useState(null);
  const [held, setHeld] = useState(null), [holding, setHolding] = useState(null);
  const [dock, setDock] = useState('crayons');
  const [note, setNote] = useState(VENDING.howTo);
  const [phase, setPhase] = useState('');
  const [arriving, setArriving] = useState(false);
  const [album, setAlbum] = useState(false), [asked, setAsked] = useState(null);
  const [photo, setPhoto] = useState(null);
  const root = useRef(null), sheetBox = useRef(null), art = useRef(null), drawn = useRef(null), partNodes = useRef([]);
  const saveButton = useRef(null), shutButton = useRef(null), albumButton = useRef(null), photoDone = useRef(null);
  const timers = useRef(new Set()), made = useRef(null), byKeys = useRef(false);
  const name = ITEMS.find(each => each.id === item)?.name ?? '';
  const shapes = useMemo(() => (item ? waveredPage(PAGES[item]) : null), [item]);
  const specks = useMemo(() => speckPicture(), []);

  const later = (ms, fn) => { const timer = setTimeout(() => { timers.current.delete(timer); fn(); }, still() ? 0 : ms); timers.current.add(timer); };
  // Focus moved for the visitor shows its ring only when they are using the keyboard.
  const quiet = (node, scroll = false) => node?.focus({ preventScroll: !scroll, focusVisible: byKeys.current });
  useEffect(() => {
    const keys = () => { byKeys.current = true; }, points = () => { byKeys.current = false; };
    document.addEventListener('keydown', keys); document.addEventListener('pointerdown', points);
    const pending = timers.current;
    return () => { document.removeEventListener('keydown', keys); document.removeEventListener('pointerdown', points); pending.forEach(clearTimeout); pending.clear(); };
  }, []);

  // With a signed-in visitor's account too (services/works-cloud.js): on opening, this browser's works and the account's
  // put together; each change sent up once the hand has rested a moment (at once when finished), and before the room
  // closes. A guest's, or a failed send, stays in this browser as before.
  const sends = useRef(new Map());
  const seenThere = key => setWorks(list => { const next = list.map(work => (work.key === key ? { ...work, synced: true } : work)); writeWorks(storage, next); return next; });
  const sendNow = work => { worksCloud.push(work).then(sent => { if (sent) seenThere(work.key); }).catch(() => {}); };
  function sendUp(work, now = false) {
    clearTimeout(sends.current.get(work.key)?.timer);
    if (now) { sends.current.delete(work.key); sendNow(work); return; }
    sends.current.set(work.key, { work, timer: setTimeout(() => { sends.current.delete(work.key); sendNow(work); }, 1500) });
  }
  // (again each time the room is entered: the visitor may have signed in since the market was opened)
  const alive = useRef(true);
  const syncAccount = () => worksCloud.pull(PARTS).then(cloud => {
    if (!alive.current || !cloud) return;
    setWorks(local => { const { list, send } = mergeWorks(local, cloud); writeWorks(storage, list); send.forEach(sendNow); return list; });
  }).catch(() => {});
  useEffect(() => {
    alive.current = true; syncAccount();
    const waiting = sends.current;
    return () => { alive.current = false; for (const { work, timer } of waiting.values()) { clearTimeout(timer); worksCloud.push(work).catch(() => {}); } waiting.clear(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Kept in this browser after every change (a new sheet only once anything is on it).
  function keep(next, done = false, base = current) {
    if (!item || (!base.key && !touched(next))) return;
    const work = { ...copy(next), key: base.key ?? newKey(), item, finished: done, at: Date.now() };
    const list = keepWork(works, work); writeWorks(storage, list); setWorks(list); setCurrent(work); sendUp(work, done);
  }
  function commit(next) { setSteps(({ done }) => ({ done: [...done, sheet], undone: [] })); setSheet(next); setFinished(false); keep(next); }
  const flash = i => { const part = partNodes.current[i]; if (!part) return; part.classList.remove('is-filling'); void part.getBBox(); part.classList.add('is-filling'); };
  const nudge = () => { const box = sheetBox.current; box?.classList.remove('is-nudged'); void box?.offsetWidth; box?.classList.add('is-nudged'); };
  function paint(i, crayonAt) {
    const fill = CRAYONS[crayonAt][0];
    if (sheet.fills[i] !== fill) { const fills = [...sheet.fills]; fills[i] = fill; commit({ fills, stickers: sheet.stickers }); flash(i); }
    sound?.play('snap');
  }
  // A part tapped: with a sticker in the hand it goes there; with a crayon, the part is ringed and coloured at once;
  // with neither, it is ringed (or let go, if it already was) and a crayon is waited for.
  function select(i, point = null) {
    if (phase) return;
    if (holding) { place(point ?? centreOf(i)); return; }
    if (held != null) { setPicked(i); paint(i, held); setNote(VENDING.painted(CRAYONS[held][1])); return; }
    if (picked === i) { setPicked(null); setNote(VENDING.unringed); return; }
    setPicked(i); sound?.play('pick'); setNote(VENDING.ringed);
    if (!wide()) setDock('crayons');
  }
  function choose(i) {
    setHolding(null);
    if (held === i) { setHeld(null); setNote(VENDING.putBack); sound?.play('remove'); return; }
    setHeld(i);
    if (picked == null) { setNote(VENDING.inHand(CRAYONS[i][1])); sound?.play('pick'); return; }
    paint(picked, i); setNote(VENDING.painted(CRAYONS[i][1]));
  }
  function hold(kind) {
    if (holding === kind || !kind) { setHolding(null); setNote(VENDING.howTo); return; }
    setHolding(kind); setHeld(null); setPicked(null); sound?.play('pick'); setNote(VENDING.holding(VENDING.sticker[kind]));
  }
  function place([x, y]) {
    if (sheet.stickers.length >= MOST) { setNote(VENDING.full); nudge(); return; }
    const turn = Math.round((Math.random() * 2 - 1) * 18);
    commit({ fills: sheet.fills, stickers: [...sheet.stickers, [holding, Math.round(x), Math.round(y), turn]] }); sound?.play('pick');
  }
  const centreOf = i => { const box = partNodes.current[i].getBBox(); return [box.x + box.width / 2, box.y + box.height / 2]; };
  const pointIn = event => {
    const point = art.current.createSVGPoint(); point.x = event.clientX; point.y = event.clientY;
    const local = point.matrixTransform(drawn.current.getScreenCTM().inverse());
    return [Math.min(300, Math.max(0, local.x)), Math.min(360, Math.max(0, local.y))];
  };
  function tapSheet(event) {
    if (!item || phase) return;
    if (holding) { place(pointIn(event)); return; }
    const stuck = event.target.closest('.color-sticker');
    if (stuck) { const at = +stuck.dataset.index; commit({ fills: sheet.fills, stickers: sheet.stickers.filter((_, i) => i !== at) }); sound?.play('remove'); setNote(VENDING.unstuck); return; }
    const part = event.target.closest('.studio-part'); if (!part) return;
    // (React's click carries no pointer kind of its own: the browser's event does)
    const point = pointIn(event), kind = event.nativeEvent?.pointerType;
    select(kind && kind !== 'mouse' ? reach(point, +part.dataset.index) : +part.dataset.index, point);
  }
  // A finger is wider than a candle's flame, a star or a button: a tap just beside a small part (on what lies under it)
  // takes the small part, the nearest within a fingertip (12/17). A mouse points exactly, so it takes what it is over.
  function reach([x, y], hit) {
    const scale = drawn.current?.getScreenCTM()?.a || 1, within = 14 / scale;
    let best = hit, gap = Infinity;
    partNodes.current.forEach((node, i) => {
      if (!node || i <= hit) return;
      // (only the little ones: a ribbon or a lid is big enough to tap, and the gift round it must stay the gift's)
      const box = node.getBBox(); if (box.width * box.height >= 400) return;
      const d = Math.hypot(Math.max(box.x - x, 0, x - box.x - box.width), Math.max(box.y - y, 0, y - box.y - box.height));
      if (d <= within && d < gap) { gap = d; best = i; }
    });
    return best;
  }
  // A tap on nothing in particular (the table, the wall, the paper's margin) lets the ring go.
  function tapRoom(event) {
    // The album open, a tap anywhere outside the book closes it.
    if (album) { if (!event.target.closest('.shop-album')) openAlbum(false); return; }
    if (picked == null || event.target.closest('.studio-part, .color-sticker, button, .shop-album, .shop-card')) return;
    setPicked(null); setNote(held != null ? VENDING.inHand(CRAYONS[held][1]) : VENDING.howTo);
  }
  function undo() { if (!steps.done.length) return; const back = steps.done.at(-1); setSteps({ done: steps.done.slice(0, -1), undone: [...steps.undone, sheet] }); setSheet(back); setFinished(false); keep(back); sound?.play('remove'); }
  function redo() { if (!steps.undone.length) return; const next = steps.undone.at(-1); setSteps({ done: [...steps.done, sheet], undone: steps.undone.slice(0, -1) }); setSheet(next); setFinished(false); keep(next); sound?.play('snap'); }
  function reset() { if (!touched(sheet)) return; commit(blankOf(item)); setPicked(null); setNote(VENDING.fresh); sound?.play('remove'); }
  function swatch(key, cardName) { if (!item || phase) return; commit({ fills: presetFills(PAGES[item].colours, key), stickers: sheet.stickers }); setPicked(null); setNote(VENDING.swatched(cardName)); sound?.play('snap'); }

  // Done: the tools fade where they are (nothing moves round them), the sheet turns to the light and is stamped; then the
  // card slides up from below while the sheet, eased smaller, rises out of its way (moved, never laid out again).
  function finish() {
    if (!item) return;
    if (!touched(sheet)) { setNote(VENDING.empty); nudge(); return; }
    setHolding(null); setPicked(null); setFinished(true); keep(sheet, true); sound?.play('cheer'); setNote(VENDING.finished(name)); setPhase('done');
    later(1200, () => { setPhase('card'); ready(); });
  }
  useEffect(() => {
    if (phase !== 'card') return;
    quiet(saveButton.current);
    // (a phone: the card lies where the drawer was; the finished sheet grows into the room above it, as large as fits,
    // from its top edge so it never moves down; and the studio is brought up to show the two together)
    if (innerWidth <= 760) {
      const studio = root.current, sheet = sheetBox.current, card = studio?.querySelector('.shop-card');
      if (sheet && card) {
        // (the card's resting place, not where it is while it slides up)
        const top = sheet.getBoundingClientRect().top - studio.getBoundingClientRect().top, room = card.offsetTop - 18 - top;
        const scale = Math.max(.7, Math.min(1.7, room / sheet.offsetHeight, (studio.clientWidth - 28) / sheet.offsetWidth));
        studio.style.setProperty('--done-scale', scale.toFixed(3));
      }
      studio?.scrollIntoView({ block: 'start', behavior: still() ? 'auto' : 'smooth' });
    }
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  // 再畫一張: the album, its four blank sheets on the left (a tap begins a new one; the work just finished is on the right,
  // its pencil there to change it again).
  const again = () => openAlbum(true);

  // Saved as it looks: the paper (its own picture, grain and rim), then the drawing, stickers and stamp over it, three
  // times the sheet's size. Made as soon as the card comes up, so a phone's share sheet can open the moment 存成圖片 is
  // tapped (services/save-picture.js); an app's own browser, or an iPhone that cannot share, gets it large to press and hold.
  async function picture() {
    const scale = 3, canvas = document.createElement('canvas'); canvas.width = SHEET[0] * scale; canvas.height = SHEET[1] * scale;
    const context = canvas.getContext('2d'), under = sheetBox.current.querySelector('.studio-sheet-paper img'), drawing = art.current.cloneNode(true);
    drawing.querySelectorAll('.studio-pick, .studio-hover, mask, .color-caption').forEach(node => node.remove());
    drawing.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); drawing.setAttribute('width', canvas.width); drawing.setAttribute('height', canvas.height);
    const over = new Image(); over.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(drawing))}`;
    await Promise.all([under.decode(), over.decode()]);
    context.fillStyle = BLANK; context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(under, 0, 0, canvas.width, canvas.height); context.drawImage(over, 0, 0, canvas.width, canvas.height);
    const caption = art.current.querySelector('.color-caption');
    if (caption) { const look = getComputedStyle(caption); context.font = `${parseFloat(look.fontSize) * scale}px ${look.fontFamily}`; context.fillStyle = look.fill; context.globalAlpha = +look.fillOpacity || 1; context.fillText(caption.textContent, CAPTION[0] * scale, CAPTION[1] * scale); context.globalAlpha = 1; }
    const blob = await new Promise(done => canvas.toBlob(done, 'image/png'));
    return { file: new File([blob], VENDING.file(item), { type: 'image/png' }), url: canvas.toDataURL('image/png') };
  }
  function ready() { const at = item; made.current = { id: at, picture: picture() }; made.current.picture.catch(() => { if (made.current?.id === at) made.current = null; }); }
  async function save() {
    if (!item) return;
    if (made.current?.id !== item) ready();
    const { file, url } = await made.current.picture;
    const how = await savePicture(file);
    if (how === 'hold') setPhoto(url);
    if (how !== 'cancelled') sound?.play('jingle');
  }
  useEffect(() => { if (photo) quiet(photoDone.current); }, [photo]); // eslint-disable-line react-hooks/exhaustive-deps
  const unphoto = () => { setPhoto(null); quiet(saveButton.current); };

  // The album: on the left four blank sheets taped in (a tap begins a new one), on the right every work kept here.
  function openAlbum(on) {
    if (on) { setAsked(null); setAlbum(true); sound?.play('pick'); return; }
    if (album) { setAlbum(false); quiet(albumButton.current); }
  }
  useEffect(() => { if (album) quiet(shutButton.current); }, [album]); // eslint-disable-line react-hooks/exhaustive-deps
  function drop(work) {
    if (asked !== work.key) { setAsked(work.key); return; }
    const list = dropWork(works, work.key); writeWorks(storage, list); setWorks(list); setAsked(null);
    clearTimeout(sends.current.get(work.key)?.timer); sends.current.delete(work.key); worksCloud.remove(work.key).catch(() => {});
    if (current.key === work.key) setCurrent({ key: null });
    sound?.play('remove');
  }

  // Opens a sheet: a new one of `next` (as everything from the machine is), or the work called `key` as it was left. The
  // way in from the market plays the table's little show (`quick` skips it, as from the album).
  function open(next = null, { quick = false, key = null, arrive = !quick } = {}) {
    if (!quick) syncAccount();
    const work = key ? works.find(each => each.key === key) : null;
    const thing = ITEMS.find(each => each.id === (work?.item ?? next)) ?? ITEMS[0];
    setItem(thing.id); setCurrent(work ? { ...work } : { key: null }); setSheet(work ? copy(work) : blankOf(thing.id)); setFinished(work?.finished ?? false);
    setSteps({ done: [], undone: [] }); setPicked(null); setHolding(null); setPhase(''); setAlbum(false); setPhoto(null); made.current = null;
    setNote(VENDING.howTo); if (!wide()) setDock('crayons');
    if (arrive) arriveNow();
    return thing.id;
  }
  // The table's little show (the sheet dropping on, the crayons and the rest coming up): from the market it waits for
  // the curtain to lift (js/vending.js).
  function arriveNow() { setArriving(false); requestAnimationFrame(() => { setArriving(true); later(1700, () => setArriving(false)); }); }
  // The market's handle on it (vending.js, through mountStudio.jsx).
  useImperativeHandle(ref, () => ({
    open, arrive: arriveNow, get item() { return item; },
    // Closed: left as it is while the studio folds away, and put back to rights once it is out of sight.
    close() { setHolding(null); setAlbum(false); later(700, () => { setPhase(''); setPhoto(null); setArriving(false); }); },
    focus: () => quiet(partNodes.current[0]),
  }));

  function keys(event) {
    if (event.key !== 'Escape') return;
    const stop = () => { event.preventDefault(); event.stopPropagation(); };
    if (album) { stop(); openAlbum(false); } else if (holding) { stop(); hold(null); } else if (picked != null) { stop(); setPicked(null); setNote(VENDING.howTo); }
  }
  function tinKeys(event) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key], at = held ?? 0;
    if (!step) return; event.preventDefault();
    const next = (at + step + CRAYONS.length) % CRAYONS.length; choose(next); root.current.querySelector(`.studio-crayon[data-index="${next}"]`)?.focus();
  }

  const newest = works.find(work => work.finished) ?? works[0] ?? null;
  // The latest three finished works, hung on the twine across the wall (a wide screen only; a tap opens the album).
  const hung = works.filter(work => work.finished).slice(0, 3);
  // How many of the four have been finished at least once (the set on the table when one is done).
  const collected = ITEMS.filter(({ id: each }) => works.some(one => one.item === each && one.finished)).length;
  const classes = ['studio', phase && 'is-done', phase === 'card' && 'is-card', arriving && 'is-arriving', album && 'is-browsing', holding && 'is-placing'].filter(Boolean).join(' ');
  return (
    <div className={classes} data-dock={dock} ref={root} onClick={tapRoom} onKeyDown={keys}>
      <div className="studio-room" aria-hidden="true">
        <PaperArt className="studio-wall" box="0 0 1440 300" draw={wall} paper={ROOM} fit="xMidYMax slice" />
        <PaperArt className="studio-bulbs" box="0 0 1440 300" draw={roomBulbs} paper={BARE} fit="xMidYMax slice" />
        <PaperArt className="studio-window" box="-8 -8 276 222" draw={windowArt} paper={ROOM} />
        <PaperArt className="studio-table" box="0 0 1440 640" draw={table} paper={ROOM} fit="xMidYMax slice" />
      </div>

      <div className="studio-top">
        <button className="studio-back" type="button" onClick={() => onBack()}>
          <PaperArt className="studio-back-art" box="0 0 140 86" draw={doorSign} paper={THING} />
          <span className="studio-back-name">{VENDING.back}</span>
        </button>
        <h2 className="shop-title" id="workshop-title" lang="en">Santa&apos;s Little Art Workshop</h2>
        <button className="studio-album" type="button" ref={albumButton} aria-label={VENDING.albumOpen(works.length)} onClick={() => openAlbum(true)}>
          <span className="studio-album-art">
            <PaperArt className="studio-album-frame" box="0 0 100 124" draw={frame} paper={SMALL} />
            <Mini className="studio-album-mini" item={newest?.item ?? SAMPLE} work={newest ?? { fills: PAGES[SAMPLE].colours, stickers: [], finished: true }} />
          </span>
          <span className="studio-album-name" aria-hidden="true">{VENDING.myWorks}</span>
        </button>
      </div>

      <div className="studio-line" aria-hidden="true" hidden={!hung.length}>
        <PaperArt className="studio-line-twine" box="0 0 400 40" draw={twine} paper={BARE} fit="none" />
        {hung.map((work, i) => (
          <button key={work.key} className="studio-line-work" type="button" tabIndex={-1} style={{ '--i': i }} onClick={() => openAlbum(true)}>
            <PaperArt className="studio-line-frame" box="0 0 100 124" draw={frame} paper={SMALL} />
            <Mini className="studio-line-mini" item={work.item} work={work} />
            <PaperArt className="studio-line-peg" box="0 0 40 40" draw={peg} paper={SMALL} />
          </button>
        ))}
      </div>

      <div className="studio-paper">
        <p className="shop-note" aria-live="polite">{note}</p>
        <div className="studio-sheet" ref={sheetBox} data-item={item ?? undefined}>
          <PaperArt className="studio-sheet-paper" box={`0 0 ${SHEET.join(' ')}`} draw={sheetPaper} paper={SHEET_PAPER} />
          <svg ref={art} viewBox={`0 0 ${SHEET.join(' ')}`} className="studio-drawing" role="group" aria-label={name || undefined} onClick={tapSheet}>
            <defs>
              <pattern id={`${id.current}-specks`} patternUnits="userSpaceOnUse" width={128} height={128}><image href={specks} width={128} height={128} preserveAspectRatio="none" /></pattern>
            </defs>
            {shapes && (
              <g ref={drawn} transform={`translate(${AT} ${AT})`}>
                {shapes.parts.map((d, i) => (
                  <g key={`${item}${i}`}>
                    <path d={d} fill={sheet.fills[i] ?? BLANK} className="studio-part" data-index={i} ref={node => { partNodes.current[i] = node; }} tabIndex={0} role="button" aria-label={VENDING.region(name, i + 1)} aria-pressed={picked === i}
                      onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select(i); } }}
                      onPointerEnter={event => { if (event.pointerType === 'mouse') setHover(i); }} onPointerLeave={event => { if (event.pointerType === 'mouse') setHover(null); }} />
                    {[[3, 1, 0], [1.3, .5, .9]].map(([width, opacity, shift]) => <path key={width} d={d} fill="none" stroke={INK} strokeWidth={width} opacity={opacity} transform={`translate(${shift} ${shift * .6})`} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />)}
                    {/* (lines of something further back, covered by the parts in front of it: coloring-pages.js `under`) */}
                    {shapes.under.filter(([after]) => after === i).map(([, line], n) => [[3, 1, 0], [1.3, .5, .9]].map(([width, opacity, shift]) => <path key={`u${n}-${width}`} d={line} fill="none" stroke={INK} strokeWidth={width} opacity={opacity} transform={`translate(${shift} ${shift * .6})`} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />))}
                  </g>
                ))}
                <rect width={300} height={360} fill={`url(#${id.current}-specks)`} pointerEvents="none" />
                <g fill="none" stroke={INK} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none">
                  {[[3, 1, 0], [1.3, .5, .9]].map(([width, opacity, shift]) => (
                    <g key={width} strokeWidth={width} opacity={opacity} transform={`translate(${shift} ${shift * .6})`}>
                      {shapes.ink.map((d, n) => <path key={n} d={d} fill={PAGES[item].ink[n].endsWith('Z') ? INK : undefined} />)}
                    </g>
                  ))}
                </g>
                {!phase && !holding && hover !== picked && <Ring id={id.current} shapes={shapes} index={hover} kind="hover" />}
                {!phase && <Ring id={id.current} shapes={shapes} index={picked} kind="pick" />}
                <g className="color-stickers">
                  {sheet.stickers.map(([kind, x, y, turn], i) => <StickerArt key={`${i}${kind}${x}${y}`} kind={kind} className="color-sticker" data-index={i} transform={`translate(${x} ${y}) rotate(${turn}) scale(1.3)`} />)}
                </g>
              </g>
            )}
            {finished && <Stamp id={id.current} caption={`${name} · ${day(current.at ?? Date.now())}`} />}
          </svg>
          {phase && <PaperArt className="studio-rosette" box="0 0 120 150" draw={rosette} paper={THING} />}
          <div className="shop-sparks" aria-hidden="true">
            {Array.from({ length: 7 }, (_, i) => <PaperArt key={i} className="shop-spark" box="-20 -20 40 40" draw={i % 2 ? STICKER_ART.flake : STICKER_ART.star} paper={SPARK} />)}
          </div>
        </div>
      </div>

      <div className="studio-tools" role="group" aria-label={VENDING.tools}>
        {[[VENDING.undo, UNDO, undo, !steps.done.length], [VENDING.redo, REDO, redo, !steps.undone.length], [VENDING.reset, eraser, reset, !touched(sheet)], [VENDING.finish, seal, finish, false]].map(([text, draw, act, off], i) => (
          <button key={text} className={`studio-thing${i === 3 ? ' is-main' : ''}`} type="button" disabled={off} onClick={act}>
            <PaperArt className="tool-art" box="0 0 100 100" draw={draw} paper={THING} />
            <span className="tool-name">{text}</span>
          </button>
        ))}
        <PaperArt className="studio-tray" box="0 0 300 300" draw={tray} paper={TRAY} />
      </div>

      <div className="studio-dock">
        <div className="studio-tabs" role="tablist" aria-label={VENDING.tools}>
          {[['crayons', VENDING.crayonTab], ['presets', VENDING.presets], ['stickers', VENDING.stickerTab]].map(([key, text]) => (
            <button key={key} className={`color-tool${dock === key ? ' is-main' : ''}`} data-kind={dock === key ? 'on' : 'off'} type="button" role="tab" aria-selected={dock === key} onClick={() => setDock(key)}>{text}</button>
          ))}
        </div>
        <div className="studio-panel" data-panel="crayons">
          <div className="studio-tin" role="radiogroup" aria-label={VENDING.crayons} onKeyDown={tinKeys}>
            <PaperArt className="tin-inside" box="0 0 320 130" draw={tinInside} paper={TIN} />
            {['is-back', 'is-front'].map((row, r) => [
              r === 1 && <PaperArt key="ledge" className="tin-ledge" box="0 0 320 130" draw={tinLedge} paper={TIN_FRONT} />,
              <div key={row} className={`tin-row ${row}`}>
                {CRAYONS.map(([, crayonName], i) => i % 2 === r && (
                  <button key={i} className="studio-crayon" data-index={i} type="button" role="radio" aria-checked={held === i} tabIndex={(held ?? 0) === i ? 0 : -1} aria-label={VENDING.crayon(crayonName)} style={{ '--n': Math.floor(i / 2) }} onClick={() => choose(i)}>
                    <PaperArt className="crayon-art" box="0 0 32 100" draw={CRAYON_ART[i]} paper={SMALL} />
                  </button>
                ))}
              </div>,
            ])}
            <PaperArt className="tin-front" box="0 0 320 130" draw={tinFront} paper={TIN_FRONT} />
          </div>
          <p className="color-name" aria-hidden="true" hidden={held == null}>{held != null && <><span>{CRAYONS[held][1]}</span><span className="color-name-en" lang="en">{CRAYONS[held][2]}</span></>}</p>
        </div>
        <div className="studio-panel" data-panel="presets">
          <div className="shop-presets" role="group" aria-label={VENDING.presets}>
            {VENDING.cards.map(([key, cardName]) => (
              <button key={key} className="shop-preset" type="button" aria-label={VENDING.preset(cardName)} onClick={() => swatch(key, cardName)}>
                <PaperArt className="shop-dots" box="0 0 104 28" draw={CARDS[key]} paper={CHIPS} />
                <span className="shop-preset-name">{cardName}</span>
                <PaperArt className="shop-peg" box="0 0 40 40" draw={peg} paper={SMALL} />
              </button>
            ))}
          </div>
        </div>
        <div className="studio-panel" data-panel="stickers">
          <div className="studio-stickers" role="group" aria-label={VENDING.stickers}>
            <PaperArt className="studio-sticker-sheet" box="0 0 196 102" draw={stickerSheet} paper={TRAY} />
            {/* (its name on a slip pinned to the sheet's corner, where the tabs are put away on a wide desk) */}
            <span className="studio-sticker-name" aria-hidden="true">{VENDING.stickerTab}</span>
            {STICKERS.map(kind => (
              <button key={kind} className="studio-sticker" type="button" aria-pressed={holding === kind} aria-label={VENDING.stick(VENDING.sticker[kind])} onClick={() => hold(kind)}>
                <PaperArt className="sticker-art" box="-24 -24 48 48" draw={STICKER_ART[kind]} paper={STICKER} />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 完成時左邊桌上：四張畫紙（畫過的是最近一張完成的樣子，沒畫過的是線稿），點一張就直接開始畫那一張（12/17） */}
      <div className="studio-set" role="group" aria-label={VENDING.setTitle(collected)} hidden={phase !== 'card'}>
        <p className="studio-set-title" aria-hidden="true">{VENDING.setTitle(collected)}</p>
        <div className="studio-set-sheets">
          {ITEMS.map(({ id: each, name: itemName }, i) => {
            const work = works.find(one => one.item === each && one.finished) ?? null;
            return (
              <button key={each} className={`studio-set-sheet${work ? ' is-drawn' : ''}`} type="button" style={{ '--i': i }} aria-label={work ? VENDING.setDone(itemName) : VENDING.albumBlank(itemName)} onClick={() => open(each, { quick: true })}>
                <PaperArt className="studio-set-frame" box="0 0 100 124" draw={frame} paper={SMALL} />
                <Mini className="studio-set-mini" item={each} work={work} />
                <PaperArt className="studio-set-tape" box="0 0 60 18" draw={WASHI[TAPES[i]]} paper={SMALL} />
              </button>
            );
          })}
        </div>
      </div>

      <div className="shop-card" role="dialog" aria-labelledby={`${id.current}-done`} hidden={phase !== 'card'}>
        {[['left', '#9fbdd2'], ['right', '#e2aaa3']].map(([side, fill]) => <PaperArt key={side} className={`shop-card-tape is-${side}`} box="0 0 60 18" draw={WASHI[fill]} paper={SMALL} />)}
        <p className="shop-card-title" id={`${id.current}-done`}>{VENDING.doneTitle}</p>
        <p className="shop-card-line">{VENDING.doneLine(name)}</p>
        <div className="shop-card-actions">
          {[[VENDING.save, keepIt, save, '', saveButton], [VENDING.again, pencil, again, ''], [VENDING.back, goBack, () => onBack(), ' is-main']].map(([text, draw, act, main, own]) => (
            <button key={text} ref={own} className={`color-tool${main}`} type="button" onClick={act}>{text}<PaperArt className="shop-card-icon" box="0 0 40 40" draw={draw} paper={SMALL} /></button>
          ))}
        </div>
      </div>

      <div className="shop-album" role="dialog" aria-modal="true" aria-labelledby={`${id.current}-album`} hidden={!album}>
        <PaperArt className="shop-album-spread" box="0 0 1000 640" draw={albumSpread} paper={BOOK} fit="none" />
        <PaperArt className="shop-album-spread is-single" box="0 0 600 1000" draw={albumPage} paper={BOOK} fit="none" />
        <div className="shop-album-ribbon">
          <PaperArt className="shop-album-ribbon-art" box="0 0 320 70" draw={albumRibbon} paper={SMALL} />
          <p className="shop-album-title" id={`${id.current}-album`} lang="en">{VENDING.album}</p>
        </div>
        <button className="shop-album-shut" type="button" ref={shutButton} aria-label={VENDING.albumClose} onClick={() => openAlbum(false)}>✕</button>
        <div className="shop-album-new" role="group" aria-label={VENDING.albumNew}>
          {ITEMS.map(({ id: each, name: itemName }, i) => (
            <button key={each} className="shop-album-blank" type="button" aria-label={VENDING.albumBlank(itemName)} onClick={() => { openAlbum(false); open(each, { quick: true }); }}>
              <Mini className="shop-album-mini" item={each} work={null} />
              <PaperArt className="shop-album-tape" box="0 0 60 18" draw={WASHI[TAPES[i]]} paper={SMALL} />
            </button>
          ))}
        </div>
        <ul className="shop-album-grid">
          {works.map(work => {
            const workName = ITEMS.find(each => each.id === work.item).name, here = work.key === current.key, asking = asked === work.key;
            return (
              <li key={work.key} className="shop-album-card" aria-label={`${workName}，${work.finished ? VENDING.albumDone : VENDING.albumHalf}，${day(work.at)}${here ? `，${VENDING.albumHere}` : ''}`}>
                <div className="shop-album-photo">
                  <Mini className="shop-album-mini" item={work.item} work={work} />
                  <PaperArt className="shop-album-corners" box="0 0 100 120" draw={photoCorners} paper={SMALL} />
                  {here && <PaperArt className="shop-album-mark" box="0 0 20 44" draw={bookmark} paper={SMALL} />}
                </div>
                <p className="shop-album-when" aria-hidden="true">{day(work.at)}</p>
                <div className="shop-album-actions">
                  <button className="shop-album-icon" type="button" aria-label={`${VENDING.albumGo}：${workName}`} title={VENDING.albumGo} onClick={() => { openAlbum(false); if (!here) open(work.item, { quick: true, key: work.key }); }}>
                    <PaperArt className="shop-album-icon-art" box="0 0 40 40" draw={pencil} paper={SMALL} />
                  </button>
                  <button className={`shop-album-icon is-drop${asking ? ' is-asking' : ''}`} type="button" aria-label={asking ? `${VENDING.albumSure}（${workName}）` : `${VENDING.albumDrop}：${workName}`} title={asking ? VENDING.albumSure : VENDING.albumDrop} onClick={() => drop(work)}>
                    <PaperArt key={asking ? 'ask' : 'drop'} className="shop-album-icon-art" box="0 0 40 40" draw={asking ? query : cross} paper={SMALL} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="shop-album-empty" hidden={works.length > 0}>
          <PaperArt className="shop-album-empty-art" box="0 0 200 160" draw={emptyAlbum} paper={SMALL} />
          <p className="sr-only">{VENDING.albumEmpty}</p>
        </div>
      </div>

      {/* (on the page, not in the studio: the studio is moved about as it opens, which would carry a fixed veil with it) */}
      {createPortal(
        <div className="shop-photo" role="dialog" aria-labelledby={`${id.current}-photo`} hidden={!photo} onClick={event => { if (event.target === event.currentTarget) unphoto(); }} onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); unphoto(); } }}>
          <div className="shop-photo-card">
            {photo && <img className="shop-photo-picture" src={photo} alt={VENDING.photoAlt(name)} />}
            {[['left', '#9fbdd2'], ['right', '#e2aaa3']].map(([side, fill]) => <PaperArt key={side} className={`shop-card-tape is-${side}`} box="0 0 60 18" draw={WASHI[fill]} paper={SMALL} />)}
            <p className="shop-photo-words" id={`${id.current}-photo`}>{VENDING.holdToSave}</p>
            <button className="color-tool is-main" type="button" ref={photoDone} onClick={unphoto}>{VENDING.holdDone}</button>
          </div>
        </div>,
        photoHost,
      )}
    </div>
  );
}
