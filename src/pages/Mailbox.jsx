// /mailbox: inside the North Pole post office (docs/MAILBOX.md). The back wall under a string of bulbs, the window onto
// the snowy village (snow falling in its glass, the sleigh crossing now and then), the title board hung from the beam,
// and the pigeonhole cabinet: each of the visitor's letters stands in a numbered hole of its own, with its postmark for
// where the wish stands (on the tree, waiting, only for Santa) and a red tag once Santa has replied; a little lamp lights
// by a reply still unread, and a reply that came in since the last visit flies in through the window first. On the
// right wall a cork board holds the visitor's North Pole pass and a note; along the front runs the counter, the elf
// behind it (ring the bell and he waves and says something useful), the stamp pad and a bundle of letters, and on its
// front the brass letter slot that leads to the Wish Room to write another. A letter tapped slides out of its hole and
// opens; Santa's reply can be kept as a postcard picture.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue } from 'framer-motion';
import PaperArt from '../components/PaperArt.jsx';
import { Avatar } from '../components/Account/Account.jsx';
import { POST_SIGN_VIEW, SOFT, cabinetBody, namePlate, clerkElf, paperButton, corkBoard, corkHolly, counterArt, counterBell, drawer,  flake, goldPostbox, kraftPass, lampDot, letterBundle, LETTER, letterHeight, linedPaper, replyPaper, postboxSign, postBeam, postBulbs, postPanels, postSign, postStripes, postWall, postWindowFrame, postWindowView, pushPin, ring, inkMark, sheet, sleigh, slotLetter, speechBubble, stampPad, wingedLetter } from '../../js/components/north-pole-art.js';
import { tagArt } from '../../js/components/paper-props.js';
import { createSound } from '../../js/components/cabin-sound.js';
import { mountTitleArt } from '../../js/components/title-art.js';
import { savePicture } from '../../js/services/save-picture.js';
import { useAccount, useAvatar, useMyWishes, useReadReply, useSignIn } from '../api/mailbox.js';
import styles from './Mailbox.module.css';

const BOARD = { paper: { scale: .8, grain: .4, shadow: .25, rim: '#f7efe2' }, eager: true }, PINS = [pushPin('#b5443c'), pushPin('#4f7d68')];
const NOTE = sheet('#fffaf0'), REPLIED = tagArt('#ad3c3b', '#87302f');
// the mailbox's buttons are slips of paper: cream, or red for the one to press
const BUTTONS = { cream: paperButton('#f6ead2', '#cdb48b'), red: paperButton('#b5443c', '#86302b') };
function PaperButton({ tone = 'cream', className = '', buttonRef, children, ...rest }) {
  return <button type="button" className={`${styles.paperButton} ${styles[tone]} ${className}`} ref={buttonRef} {...rest}><PaperArt box="0 0 200 64" draw={BUTTONS[tone]} paper={SOFT} fit="none" className={styles.fill} /><span className={styles.label}>{children}</span></button>;
}
const MARKS = { tree: ring('#3f6653'), waiting: ring('#b07b18'), secret: ring('#6b5a4e'), pass: ring('#b5443c') };
const INK = { tree: inkMark('#3f6653'), waiting: inkMark('#b07b18'), secret: inkMark('#6b5a4e') };
const day = at => { if (!at) return ''; const date = new Date(at); return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`; };
const short = at => { if (!at) return ''; const date = new Date(at); return `${date.getMonth() + 1}/${date.getDate()}`; };
const stateOf = ({ visibility, status }) => status === 'rejected' || visibility === 'private' ? ['secret', '只給聖誕老人'] : status === 'approved' ? ['tree', '掛在樹上'] : ['waiting', '等待中'];
// (a phone held either way, or a tablet held upright: the room stacks its parts, as Mailbox.module.css does at the same sizes)
const STACKED = '(max-width: 700px), (max-width: 1100px) and (orientation: portrait), (max-height: 500px) and (orientation: landscape)';
const stacked = () => matchMedia(STACKED).matches;
const clamp = (low, value, high) => Math.min(high, Math.max(low, value));
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// What the elf says (docs/MAILBOX-DESIGN.md §3.2): by himself as the page opens, how to read the drawers (or, with no letter
// yet, where to write one); and at the bell, one after another.
const HINT = '有郵戳的抽屜裡有你的信；把手夾著紅卡的，是聖誕老人回信了。', FIRST = '信箱還是空的。點左邊的金色郵筒，寫第一封信給聖誕老人吧！';
const ELF = ['叮！歡迎來到北極郵局。', HINT, '回信通常要等上幾天，別著急喔。', '想再寫一封？點金色郵筒就可以。'];
// (a guest also hears where to sign in: a phone has no cork board with the pass, the user found it took too much room)
const GUEST = '想換手機也看得到信？點右上角的頭像，用 Google 登入就可以。';
// Replies already seen flying in (kept in this browser), so each flies in once.
const FLOWN = 'holy-merry:replies-flown:v1';
const store = (() => { try { return globalThis.localStorage ?? null; } catch { return null; } })();
const flown = () => { try { return new Set(JSON.parse(store?.getItem(FLOWN) ?? '[]')); } catch { return new Set(); } };
const keepFlown = id => { try { store?.setItem(FLOWN, JSON.stringify([...flown(), id].slice(-80))); } catch { /* fine */ } };

// Santa's reply as a postcard picture, 1500 × 1000: airmail edging, a stamp and its postmark, the greeting, the reply
// (its size chosen to fit) and the signature with a wax seal. Drawn with the page's own fonts, loaded first.
async function postcard(wish) {
  const look = getComputedStyle(document.documentElement), body = look.getPropertyValue('--font-body').trim(), display = look.getPropertyValue('--font-display').trim();
  await Promise.all([document.fonts.load(`700 64px ${display}`), document.fonts.load(`40px ${body}`)]).catch(() => {});
  const canvas = document.createElement('canvas'); canvas.width = 1500; canvas.height = 1000;
  const c = canvas.getContext('2d');
  c.fillStyle = '#fbf1da'; c.fillRect(0, 0, 1500, 1000);
  // (the paper's grain: a scatter of specks a shade darker and lighter, the same every time)
  let seed = 11; const rand = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 2600; i++) { c.fillStyle = rand() < .5 ? '#efe2c4' : '#fffaf0'; c.globalAlpha = .55; c.fillRect(rand() * 1500, rand() * 1000, 2 + rand() * 3, 2 + rand() * 3); }
  c.globalAlpha = 1;
  for (let i = 0; i < 2; i++) { c.setLineDash([46, 46]); c.lineDashOffset = i * 46; c.strokeStyle = i ? '#4f6f9a' : '#b5443c'; c.lineWidth = 16; c.strokeRect(40, 40, 1420, 920); }
  c.setLineDash([]);
  c.fillStyle = '#fffdf6'; c.fillRect(1210, 90, 190, 230); c.fillStyle = '#dcebdf'; c.fillRect(1226, 106, 158, 198);
  c.fillStyle = '#3f6653'; c.beginPath(); c.moveTo(1305, 130); c.lineTo(1360, 270); c.lineTo(1250, 270); c.closePath(); c.fill(); c.fillStyle = '#8a6248'; c.fillRect(1296, 270, 18, 22);
  c.strokeStyle = '#6b5a4e'; c.globalAlpha = .7; c.lineWidth = 5; c.beginPath(); c.arc(1180, 300, 92, 0, Math.PI * 2); c.stroke(); c.lineWidth = 2; c.beginPath(); c.arc(1180, 300, 76, 0, Math.PI * 2); c.stroke();
  c.fillStyle = '#6b5a4e'; c.font = `700 30px ${display}`; c.textAlign = 'center'; c.fillText('NORTH POLE', 1180, 292); c.fillText('12 · 25', 1180, 330); c.globalAlpha = 1; c.textAlign = 'left';
  // a sprig of holly by the greeting (the site's holly leaf, paper-art.js), three leaves and three berries
  const leaf = new Path2D('M0 0C-4-5-12-7-17-5-13-11-15-16-13-23-9-20-7-19-5-20-6-26-6-31-2-38 0-42 2-42 4-38 7-31 7-26 6-20 8-19 10-20 14-23 16-16 14-11 18-5 13-7 5-5 0 0Z');
  for (const angle of [-68, 4, 72]) { c.save(); c.translate(124, 150); c.scale(1.7, 1.7); c.rotate(angle * Math.PI / 180); c.fillStyle = '#5f8a70'; c.fill(leaf); c.restore(); }
  for (const [x, y] of [[116, 156], [132, 160], [124, 144]]) { c.fillStyle = '#b4544c'; c.beginPath(); c.arc(x, y, 9, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = '#a8423b'; c.font = `700 78px ${display}`; c.fillText(`Dear ${wish.nickname},`, 178, 200);
  // the reply, kept clear of the postmark, its size chosen to fit, set in the middle of the space below the greeting
  const width = 900;
  let size = 46, lines = [];
  for (; size >= 26; size -= 2) {
    c.font = `${size}px ${body}`; lines = [];
    for (const part of (wish.reply ?? '').split('\n')) { let line = ''; for (const ch of [...part]) { if (c.measureText(line + ch).width > width) { lines.push(line); line = ch; } else line += ch; } lines.push(line); }
    if (lines.length * size * 1.75 <= 500) break;
  }
  const top = 260 + Math.max(0, (500 - lines.length * size * 1.75) / 2) + size;
  c.fillStyle = '#5b3d2e'; lines.forEach((line, i) => c.fillText(line, 150, top + i * size * 1.75));
  c.fillStyle = '#8f3530'; c.font = `700 96px ${display}`; c.fillText('Santa', 1020, 900);
  c.fillStyle = '#a8342f'; c.beginPath(); c.arc(1340, 860, 46, 0, Math.PI * 2); c.fill(); c.fillStyle = '#c2453e'; c.beginPath(); c.arc(1340, 860, 32, 0, Math.PI * 2); c.fill();
  const blob = await new Promise(done => canvas.toBlob(done, 'image/png'));
  return { file: new File([blob], `santa-reply-${short(wish.createdAt).replace('/', '-')}.png`, { type: 'image/png' }), url: canvas.toDataURL('image/png') };
}

const SIGN_GAP = 46, WALK = 55, BACK = 220, TALK = 4200, FIRST_TALK = 6000, PULL = 220;
// How many drawers, wherever the page is open (docs/MAILBOX.md): as many across as fit at about CELL wide (3 to 8 when
// the room is stacked, 3 to 6 beside the window and the cork board), and as many rows as there is room for under the
// hanging sign on a computer (2 to 4; up to 4 when stacked, the page scrolling), but no more than the letters need with
// one spare row; letters past them scroll in the cabinet.
const CELL = { stacked: 120, tablet: 155, wide: 95 };
function Room({ letters, settled, guest, opened, board, onOpen, cells }) {
  const [upright, setUpright] = useState(stacked), [grid, setGrid] = useState(() => (stacked() ? { columns: 3, rows: 2 } : { columns: 6, rows: 3 })), [talk, setTalk] = useState(null), [waving, setWaving] = useState(false), [flight, setFlight] = useState(null), [landed, setLanded] = useState(null), [pulled, setPulled] = useState(null), [walking, setWalking] = useState(false);
  const sound = useRef(null), room = useRef(null), glass = useRef(null), said = useRef(0), quiet = useRef(null);
  const sign = useRef(null), shelf = useRef(null), plate = useRef(null), list = useRef(null), cork = useRef(null), filled = useRef(0);
  filled.current = letters?.length ?? 0;
  // (turning a tablet over changes the layout)
  useEffect(() => { const query = matchMedia(STACKED), turn = () => setUpright(query.matches); query.addEventListener('change', turn); return () => query.removeEventListener('change', turn); }, []);
  // Count the pigeonholes from the room as it is now, and again whenever it changes size.
  useLayoutEffect(() => {
    if (!room.current || !list.current || !shelf.current || !plate.current || !sign.current) return undefined;
    const fit = () => {
      const look = getComputedStyle(list.current), width = list.current.clientWidth, across = parseFloat(look.columnGap) || 0, down = parseFloat(look.rowGap) || 0;
      if (!width) return;
      // (an upright tablet's drawers a little larger: the user found the room there too empty)
      const across0 = upright && width > 640 ? CELL.tablet : upright ? CELL.stacked : CELL.wide;
      const columns = upright ? clamp(3, Math.round(width / across0), 8) : clamp(3, Math.round(width / CELL.wide), 6);
      const cell = (width - across * (columns - 1)) / columns * 88 / 120;
      let rows = 2;
      if (!upright) {
        // the cabinet stands on the counter; above its name plate the sign needs its own height, SIGN_GAP, and its highest
        // place (the room's CSS: clamp(1.6rem, 6cqh, 3rem) from the top)
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16, box = room.current.getBoundingClientRect(), cabinet = shelf.current.getBoundingClientRect();
        const highest = clamp(1.6 * rem, .06 * box.height, 3 * rem) + sign.current.offsetHeight + SIGN_GAP, above = cabinet.top - plate.current.getBoundingClientRect().top;
        const space = cabinet.bottom - box.top - (shelf.current.offsetHeight - list.current.offsetHeight) - above - highest;
        rows = clamp(2, Math.floor((space + down) / (cell + down)), 4);
      } else rows = 4; // stacked: the page scrolls, so up to 4 rows (as the letters need, below)
      // only as many rows as the letters need and one spare row (at least 2): a whole wall of empty drawers looked like too
      // many (the user); more letters than fit still scroll in the cabinet
      rows = Math.min(rows, Math.max(2, Math.ceil((filled.current + 1) / columns)));
      list.current.style.setProperty('--shown', `${Math.floor(rows * cell + (rows - 1) * down) + 1}px`);
      setGrid(old => (old.columns === columns && old.rows === rows ? old : { columns, rows }));
    };
    fit();
    // (and when the cork board changes: the pass comes once the account is known, and above a stacked cabinet it moves it down)
    const watch = new ResizeObserver(fit); watch.observe(room.current); watch.observe(sign.current); if (cork.current) watch.observe(cork.current);
    return () => watch.disconnect();
  }, [upright, letters?.length]);
  // The hanging sign comes down to just above the cabinet's name plate (SIGN_GAP between them), wherever the plate is: on a
  // tall screen the room's top is far above it, and more letters make the cabinet taller (docs/MAILBOX.md). Never higher
  // than the room's CSS puts it; a phone stacks them and keeps its own.
  useLayoutEffect(() => {
    if (upright || !room.current || !sign.current || !plate.current) return undefined;
    const place = () => {
      const top = plate.current.getBoundingClientRect().top - room.current.getBoundingClientRect().top;
      room.current.style.setProperty('--sign-top', `${Math.round(top - SIGN_GAP - sign.current.offsetHeight)}px`);
    };
    place();
    const watch = new ResizeObserver(place); watch.observe(room.current); watch.observe(shelf.current);
    return () => watch.disconnect();
  }, [upright]);
  // The elf walks the whole counter to and fro with his letter (docs/MAILBOX-DESIGN.md §3.2), passing behind the postbox,
  // the bell and the stamp pad and in front of the cabinet and the cork board (he never takes a tap). He stops to talk:
  // back at his place (where the CSS puts him) for the bell, facing front. `x` moves him, `face` turns him round.
  const x = useMotionValue(0), face = useMotionValue(1), elf = useRef(null), stride = useRef({ token: 0, run: null });
  const reach = () => {
    const box = room.current?.getBoundingClientRect(), me = elf.current;
    if (!box || !me) return null;
    const edge = Math.max(16, box.width * .02), home = me.offsetLeft;
    me.dataset.reach = `${Math.round(edge - home)},${Math.round(box.width - edge - me.offsetWidth - home)}`;
    return { min: edge - home, max: box.width - edge - me.offsetWidth - home };
  };
  const halt = () => { stride.current.token++; stride.current.run?.stop(); stride.current.run = null; };
  async function walk() {
    halt();
    if (still() || !elf.current) return;
    const token = stride.current.token, mine = () => stride.current.token === token;
    setWalking(true);
    for (let heading = 1; mine();) {
      const range = reach(); if (!range) break;
      const to = heading > 0 ? range.max : range.min;
      stride.current.run = animate(x, to, { duration: Math.abs(to - x.get()) / WALK, ease: 'linear' }); await stride.current.run;
      if (!mine()) return;
      stride.current.run = animate(face, -heading, { duration: .3 }); await stride.current.run;
      heading = -heading;
    }
  }
  // back to his place at an easy walk, facing the way he goes, then turned to the front (true unless the bell was rung
  // again on the way). The user found a dash back too quick.
  async function comeBack() {
    halt();
    const token = stride.current.token, from = x.get();
    if (!still() && Math.abs(from) > 4) {
      setWalking(true); animate(face, from > 0 ? -1 : 1, { duration: .2 });
      stride.current.run = animate(x, 0, { duration: clamp(.6, Math.abs(from) / BACK, 3), ease: 'easeInOut' }); await stride.current.run;
    } else x.set(0);
    if (stride.current.token !== token) return false;
    setWalking(false); animate(face, 1, { duration: still() ? 0 : .2 });
    return true;
  }
  // a bubble over him for a while, then (unless something else made him talk) he walks on
  function say(words, length) {
    setTalk(words); clearTimeout(quiet.current);
    quiet.current = setTimeout(() => { setTalk(null); quiet.current = setTimeout(walk, 1000); }, length);
  }
  // As the page opens: once the Loading has gone and the letters are known, the hint from his place, then off he goes.
  const [ready, setReady] = useState(() => !document.documentElement.classList.contains('is-loading')), greeted = useRef(false);
  useEffect(() => { if (ready) return undefined; const done = () => setReady(true); addEventListener('site-loader:done', done, { once: true }); return () => removeEventListener('site-loader:done', done); }, [ready]);
  useEffect(() => {
    if (!ready || !settled || greeted.current) return undefined;
    greeted.current = true;
    const id = setTimeout(() => say(letters?.length ? HINT : FIRST, FIRST_TALK), 600);
    return () => clearTimeout(id);
  }, [ready, settled]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { halt(); sound.current?.destroy(); clearTimeout(quiet.current); }, []);
  // A drawer tapped is pulled out a little first, and the letter rises out of it (the reading view takes it from there);
  // it slides back in once the letter is put back.
  useEffect(() => { if (!opened) setPulled(null); }, [opened]);
  const pull = wish => { setPulled(wish.id); setTimeout(() => onOpen(wish), still() ? 0 : PULL); };
  const { columns, rows } = grid, count = letters?.length ?? 0;
  const slots = Array.from({ length: Math.max(columns * rows, Math.ceil(count / columns) * columns) }, (_, i) => letters?.[i] ?? null);
  // The bell: a ding, the elf comes back to his place, waves, and says the next useful thing.
  const ringBell = async () => {
    (sound.current ??= createSound()).play('ding'); setTalk(null); clearTimeout(quiet.current);
    if (!(await comeBack())) return;
    setWaving(false); requestAnimationFrame(() => setWaving(true));
    const lines = guest ? [...ELF.slice(0, 3), GUEST, ELF[3]] : ELF;
    say(lines[said.current++ % lines.length], TALK);
  };
  // A reply come in since the last visit: a winged letter flies from the window (a phone: from the top) to its hole.
  useLayoutEffect(() => {
    if (!letters || flight) return;
    const seen = flown(), fresh = letters.find(wish => wish.reply && !wish.replyRead && !seen.has(wish.id));
    if (!fresh) return;
    const cell = cells.current.get(fresh.id), box = room.current?.getBoundingClientRect();
    if (still() || !cell || !box) { keepFlown(fresh.id); return; }
    const to = cell.getBoundingClientRect(), from = upright ? { left: box.left + box.width / 2 - 30, top: box.top + 8, width: 60, height: 40 } : glass.current.getBoundingClientRect();
    setFlight({ id: fresh.id, from: [from.left - box.left + from.width / 2 - 40, from.top - box.top + from.height / 2 - 25], to: [to.left - box.left + to.width / 2 - 40, to.top - box.top + to.height / 2 - 25] });
  }, [letters]); // eslint-disable-line react-hooks/exhaustive-deps
  const land = () => { keepFlown(flight.id); setLanded(flight.id); setFlight(null); sound.current ??= createSound(); sound.current.play('jingle'); };
  return (
    <section className={styles.room} aria-label="北極郵局" ref={room}>
      {upright ? <>
        {/* (stacked: the wall in three bands, each lined up with what hangs on it: the beam and its bulbs a strip of their own
            at the top, the cream paper behind everything, the panelling just where the elf walks, docs/MAILBOX-DESIGN.md §4.2) */}
        <PaperArt box="0 0 1600 900" draw={postStripes} paper={SOFT} fit="none" className={styles.stripes} />
        <div className={styles.beam} aria-hidden="true">
          <PaperArt box="0 0 1600 160" draw={postBeam} paper={SOFT} fit="xMidYMin slice" className={styles.fill} />
          <PaperArt box="0 0 1600 160" draw={postBulbs} fit="xMidYMin slice" className={styles.fill} />
        </div>
        <PaperArt box="0 0 1600 348" draw={postPanels} paper={SOFT} fit="xMidYMin slice" className={styles.panels} />
      </> : <>
        <PaperArt box="0 0 1600 900" draw={postWall} paper={SOFT} fit="xMidYMin slice" className={styles.wall} />
        <PaperArt box="0 0 1600 900" draw={postBulbs} fit="xMidYMin slice" className={styles.bulbs} />
      </>}
      <Pane glass={glass} />
      {/* (a stacked room wide enough for it, an upright tablet: a second window, so the sign hangs between two, docs/MAILBOX-DESIGN.md §4.2) */}
      {upright && <Pane twin />}
      <div className={styles.board} ref={sign}>
        <PaperArt box={POST_SIGN_VIEW.join(' ')} draw={postSign} paper={BOARD} className={styles.signPaper} />
        <h1 className={styles.title} lang="en" ref={node => { if (node && !node.querySelector('.title-art')) { node.textContent = 'My Mailbox'; mountTitleArt(node, 'my-mailbox'); } }} />
      </div>
      <div className={styles.cabinet} ref={shelf}>
        <PaperArt box="0 0 600 400" draw={cabinetBody} paper={SOFT} fit="none" className={styles.fill} />
        <div className={styles.plate} aria-hidden="true" ref={plate}><PaperArt box="0 0 360 64" draw={namePlate} paper={SOFT} fit="none" className={styles.fill} /><span className={styles.plateText} lang="en">NORTH POLE POST</span></div>
        <ul className={styles.slots} aria-label="我的信" ref={list} style={{ '--columns': columns }}>
          {slots.map((wish, i) => (
            <li key={wish?.id ?? `empty${i}`} className={`${styles.cell} ${wish ? '' : styles.vacant} ${wish && (pulled === wish.id || opened === wish.id) ? styles.pulled : ''}`} ref={node => { if (wish && node) cells.current.set(wish.id, node); }}>
              <div className={styles.front}>
                <PaperArt box="0 0 100 72" draw={drawer} fit="none" className={styles.fill} />
                {wish && <DrawerLetter wish={wish} index={i} hideFlag={flight?.id === wish.id} popFlag={landed === wish.id} onOpen={() => pull(wish)} />}
                {wish?.reply && !wish.replyRead && flight?.id !== wish.id && <PaperArt box="0 0 24 24" draw={lampDot} className={styles.lamp} />}
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div className={styles.cork} ref={cork}>
        <PaperArt box="0 0 300 380" draw={corkBoard} paper={SOFT} fit="none" className={styles.fill} />
        <PaperArt box="0 0 60 44" draw={corkHolly} paper={SOFT} className={styles.corkHolly} />
        <div className={styles.pinned}>{board}</div>
      </div>
      <motion.div className={styles.elf} ref={elf} style={{ x }} aria-hidden="true">
        <motion.div className={`${styles.fill} ${walking ? styles.stepping : ''}`} style={{ scaleX: face }}>
          <PaperArt box="0 0 160 200" draw={clerkElf} paper={SOFT} className={`${styles.fill} ${waving ? styles.waving : ''}`} />
        </motion.div>
      </motion.div>
      <AnimatePresence>{talk && (
        <motion.div key={talk} className={styles.bubble} role="status" initial={{ opacity: 0, y: 8, scale: .9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }}>
          <PaperArt box="0 0 260 120" draw={speechBubble} paper={SOFT} fit="none" className={styles.fill} /><p>{talk}</p>
        </motion.div>
      )}</AnimatePresence>
      <div className={styles.counter}>
        <PaperArt box="0 0 1600 320" draw={counterArt} paper={SOFT} fit="xMidYMin slice" className={styles.fill} />
        <button type="button" className={styles.bell} aria-label="按服務鈴" onClick={ringBell}><PaperArt box="0 0 80 70" draw={counterBell} paper={SOFT} className={styles.fill} /></button>
        <PaperArt box="0 0 140 70" draw={stampPad} paper={SOFT} className={styles.pad} />
        <PaperArt box="0 0 130 70" draw={letterBundle} paper={SOFT} className={styles.bundle} />
        {/* the gold postbox on the counter (docs/MAILBOX-DESIGN.md §3.3), a little sign standing on top: a letter peeps out of its
            slot as you come near */}
        <a className={styles.postbox} href="/wish" aria-label="金色郵筒：再寫一封信給聖誕老人">
          <PaperArt box="0 0 120 150" draw={goldPostbox} paper={SOFT} className={styles.fill} />
          <span className={styles.peek} aria-hidden="true"><PaperArt box="0 0 100 80" draw={slotLetter} paper={SOFT} className={`${styles.fill} ${styles.peekLetter}`} /></span>
          <span className={styles.postTag} aria-hidden="true"><PaperArt box="0 0 150 84" draw={postboxSign} paper={SOFT} className={styles.fill} /><span className={styles.tagWords}>寫一封新信</span></span>
        </a>
      </div>
      {flight && (
        <motion.div className={styles.flight} aria-hidden="true" initial={{ x: flight.from[0], y: flight.from[1], scale: 1.3, rotate: -10, opacity: 0 }}
          animate={{ x: [flight.from[0], (flight.from[0] + flight.to[0]) / 2, flight.to[0]], y: [flight.from[1], Math.min(flight.from[1], flight.to[1]) - 60, flight.to[1]], scale: [1.3, 1.1, .5], rotate: [-10, 8, 0], opacity: [0, 1, 1] }}
          transition={{ duration: 2.4, delay: .8, ease: 'easeInOut' }} onAnimationComplete={land}>
          <PaperArt box="0 0 80 50" draw={wingedLetter} className={styles.fill} />
        </motion.div>
      )}
    </section>
  );
}
// A window onto the village: the view, then what flies past in the glass, then the frame over both (the sleigh goes
// behind the frame). The twin is the stacked room's second window; its sleigh comes by at another time.
function Pane({ glass = null, twin = false }) {
  return (
    <div className={`${styles.window} ${twin ? styles.twin : ''}`} aria-hidden="true">
      <PaperArt box="0 0 300 384" draw={postWindowView} paper={SOFT} className={styles.fill} />
      <div className={styles.glass} ref={glass}>
        {Array.from({ length: 7 }, (_, i) => <PaperArt key={i} box="0 0 40 40" draw={flake} className={styles.glassFlake} />)}
        <PaperArt box="0 0 200 64" draw={sleigh} className={styles.sleigh} />
      </div>
      <PaperArt box="0 0 300 384" draw={postWindowFrame} paper={SOFT} className={styles.fill} />
    </div>
  );
}
// A letter in its drawer (docs/MAILBOX-DESIGN.md §3.1): on the drawer's label card the day it was sent, and over the
// card's left edge a little postmark for where the wish stands; a red tag hung on the handle once Santa has replied
// (swaying until it is read; popping out as a new one lands). Opened, the letter flies out of it (Reading, below).
function DrawerLetter({ wish, index, hideFlag, popFlag, onOpen }) {
  const [mark, label] = stateOf(wish), unread = wish.reply && !wish.replyRead;
  return (
    <motion.button type="button" className={`${styles.drawerButton} ${unread ? styles.unread : ''}`} onClick={onOpen} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .3 + index * .04 }}
      aria-label={`${day(wish.createdAt)} 的信，${label}${wish.reply ? (unread ? '，聖誕老人回信了，還沒讀' : '，聖誕老人回信了') : ''}`}>
      <span className={styles.drawerDay}>{short(wish.createdAt)}</span>
      <span className={styles.drawerMark}><PaperArt box="0 0 120 120" draw={INK[mark]} className={styles.fill} /></span>
      {wish.reply && !hideFlag && (
        <motion.span className={styles.flag} initial={popFlag ? { scale: 0 } : false} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 14 }}>
          <PaperArt box="0 0 240 90" draw={REPLIED} fit="none" className={styles.fill} />
        </motion.span>
      )}
    </motion.button>
  );
}
// (shown only once the account is known, so its sign-in button never waits on Firebase)
function Pass({ who, avatar, session }) {
  const google = who.kind === 'google';
  return (
    <section className={styles.pass} aria-labelledby="pass-name">
      <PaperArt box="0 0 360 200" draw={kraftPass} paper={SOFT} fit="none" className={styles.passPaper} />
      <span className={styles.passFace}><Avatar id={avatar} guest={!google} className={styles.fill} /></span>
      <div className={styles.passText}>
        <p className={styles.passKind} lang="en">NORTH POLE PASS</p>
        <p className={styles.passName} id="pass-name">{google ? who.name || '朋友' : '訪客'}</p>
        <p className={styles.passNote}>{google ? '你的信和聖誕老人的回信都保存在帳號裡，換裝置也能看到。' : 'Google 登入後，信就會保存在你的帳號裡，換裝置也能看到。'}</p>
        {!google && <PaperButton tone="red" className={styles.go} disabled={session.busy} onClick={session.start}>{session.busy ? '登入中……' : '用 Google 登入'}</PaperButton>}
      </div>
      {google && <span className={styles.stamp}><PaperArt box="0 0 120 120" draw={MARKS.pass} className={styles.fill} /><span className={styles.stampText}>已登記</span></span>}
    </section>
  );
}
// A letter on its paper: the words set on the ruled lines (one line of type to a rule, starting right of the red margin),
// and the paper as long as they are (at least `least` rules). How many rules: the words' height in lines, measured, plus
// one; it depends only on the width, so measuring never changes it. The two papers' drawings, each length cut once.
const papers = new Map(), paperFor = (kind, rules) => { const key = `${kind}${rules}`; if (!papers.has(key)) papers.set(key, (kind === 'reply' ? replyPaper : linedPaper)(rules)); return papers.get(key); };
function Letter({ kind, sheetRef, least = 7, className, children }) {
  const box = useRef(null), words = useRef(null), [rules, setRules] = useState(least);
  useLayoutEffect(() => {
    const count = () => { const width = box.current?.offsetWidth; if (!width || !words.current) return; const line = width * LETTER.rule / LETTER.width; const top = parseFloat(getComputedStyle(words.current).paddingTop) || 0; setRules(Math.max(least, Math.round((words.current.offsetHeight - top) / line) + 1)); };
    count(); const watch = new ResizeObserver(count); watch.observe(box.current); return () => watch.disconnect();
  }, [least]);
  const height = letterHeight(rules) + (kind === 'reply' ? 24 : 0), draw = useMemo(() => paperFor(kind, rules), [kind, rules]);
  return (
    <div className={`${styles.letter} ${className}`} style={{ aspectRatio: `${LETTER.width} / ${height}` }} ref={node => { box.current = node; if (sheetRef) sheetRef.current = node; }}>
      <PaperArt box={`0 0 ${LETTER.width} ${height}`} draw={draw} paper={SOFT} fit="none" className={styles.sheetPaper} />
      <div className={styles.words} ref={words}>{children}</div>
    </div>
  );
}
// Reading a letter (docs/MAILBOX-DESIGN.md §3.1, redone 12/12: the user found the old view jerky, the envelope jumping to
// the top and everything off to one side). No envelope: the drawer is pulled, the letter itself flies out of it to the
// middle of the screen, and Santa's reply slides out from behind it; side by side on a computer or a tablet, one under the
// other on a phone. Put back, it flies back into its drawer. Only transforms and opacity move; under reduced motion it
// simply fades. `drawer()` is where its drawer is on the screen now.
function Reading({ wish, drawer, onClosed, keep, saving, photo }) {
  const [mark, label] = stateOf(wish), veil = useRef(null), mine = useRef(null), reply = useRef(null), rest = useRef(null), gone = useRef(false);
  // from the drawer to `sheet`'s own place: the offset and the size it starts (or ends) at
  const offset = sheet => {
    const from = drawer(); if (!from || !sheet) return null;
    const to = sheet.getBoundingClientRect();
    return { x: from.left + from.width / 2 - (to.left + to.width / 2), y: from.top + from.height / 2 - (to.top + to.height / 2), scale: Math.max(.08, from.width * .7 / to.width) };
  };
  useLayoutEffect(() => {
    const quiet = still(), at = quiet ? null : offset(mine.current);
    animate(veil.current, { opacity: [0, 1] }, { duration: .25 });
    if (at) animate(mine.current, { x: [at.x, 0], y: [at.y, 0], scale: [at.scale, 1], rotate: [-8, 0], opacity: [1, 1] }, { duration: .7, ease: [.2, .8, .25, 1] });
    else animate(mine.current, { opacity: [0, 1] }, { duration: .25 });
    if (reply.current) animate(reply.current, quiet ? { opacity: [0, 1] } : { x: [-90, 0], rotate: [-4, 0], opacity: [0, 1] }, { duration: quiet ? .25 : .45, delay: quiet ? 0 : .55, ease: 'easeOut' });
    animate(rest.current, quiet ? { opacity: [0, 1] } : { opacity: [0, 1], y: [10, 0] }, { duration: .3, delay: quiet ? 0 : .7 });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Put back in one movement (the user found it stopped twice: the letter set off slowly, then sat on its drawer while the
  // dark faded): it leaves at once, the dark fades as it flies, it fades into its drawer, and the drawer shuts as it lands.
  async function close() {
    if (gone.current) return;
    gone.current = true;
    const quiet = still(), at = quiet ? null : offset(mine.current), fly = .46;
    animate(rest.current, { opacity: 0 }, { duration: .12 });
    if (reply.current) animate(reply.current, quiet ? { opacity: 0 } : { x: -90, rotate: -4, opacity: 0 }, { duration: .22 });
    animate(veil.current, { opacity: 0 }, { duration: quiet ? .2 : fly * .8, delay: quiet ? 0 : fly * .2 });
    if (at) {
      animate(mine.current, { opacity: 0 }, { duration: fly * .3, delay: fly * .7 });
      await animate(mine.current, { x: at.x, y: at.y, scale: at.scale, rotate: -8 }, { duration: fly, ease: [.35, 0, .25, 1] });
    } else await animate(mine.current, { opacity: 0 }, { duration: .2 });
    onClosed();
  }
  useEffect(() => { const shut = event => { if (event.key === 'Escape') close(); }; addEventListener('keydown', shut); return () => removeEventListener('keydown', shut); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={styles.reading} role="dialog" aria-modal="true" aria-label="讀信" onClick={event => { if (event.target === event.currentTarget || event.target.dataset.desk !== undefined) close(); }}>
      <div className={styles.veil} ref={veil} aria-hidden="true" />
      <div className={styles.desk} data-desk="">
        <div className={styles.pair}>
          <Letter kind="mine" sheetRef={mine} least={6} className={styles.mine}>
            <p className={styles.slip}><span className={styles.slipMark}><PaperArt box="0 0 120 120" draw={INK[mark]} className={styles.fill} /></span>{day(wish.createdAt)} 寄出・{label}</p>
            <p className={styles.head} lang="en">Dear Santa,</p><p className={styles.text}>{wish.content}</p><p className={styles.sign}>—— {wish.nickname}</p>
          </Letter>
          {wish.reply ? (
            <Letter kind="reply" sheetRef={reply} least={4} className={styles.reply}>
              <p className={styles.head} lang="en">Dear {wish.nickname},</p><p className={styles.text}>{wish.reply}</p><p className={`${styles.sign} ${styles.santa}`} lang="en">Santa</p>
            </Letter>
          ) : (
            <div className={styles.waitNote} ref={reply}>
              <PaperArt box="0 0 260 300" draw={NOTE} paper={SOFT} fit="none" className={styles.notePaper} />
              <PaperArt box="0 0 24 24" draw={PINS[0]} className={styles.pin} />
              <p>聖誕老人還在讀這封信。回信到了，抽屜的把手會掛一張紅色小卡。</p>
            </div>
          )}
        </div>
        <div className={styles.rest} ref={rest}>
          {photo ? (
            <div className={styles.photo}>
              <img src={photo} alt="聖誕老人回信的明信片" />
              <p>長按圖片，選「加入照片」就能存到手機</p>
            </div>
          ) : null}
          <div className={styles.readingActions}>
            {wish.reply && !photo && <PaperButton tone="red" disabled={saving} onClick={keep}>{saving ? '做明信片中……' : '把回信存成明信片'}</PaperButton>}
            <PaperButton buttonRef={node => node?.focus({ preventScroll: true })} onClick={close}>放回抽屜</PaperButton>
          </div>
        </div>
      </div>
    </div>
  );
}
export default function Mailbox() {
  const who = useAccount(), letters = useMyWishes(who.data?.uid), read = useReadReply(who.data?.uid), session = useSignIn(), avatar = useAvatar(who.data);
  const [opened, setOpened] = useState(null), [photo, setPhoto] = useState(null), [saving, setSaving] = useState(false);
  useEffect(() => { document.title = '我的信箱 — Holy Merry!'; document.body.className = 'mailbox-page'; document.body.dataset.pageReady = 'page'; }, []);
  const closed = () => { setOpened(null); setPhoto(null); }, cells = useRef(new Map());
  const open = wish => { setOpened(wish.id); if (wish.reply && !wish.replyRead) read.mutate(wish.id); };
  const reading = letters.data?.find(wish => wish.id === opened) ?? null;
  // Santa's reply kept as a postcard: shared or downloaded, or (an app's own browser) shown large to press and hold.
  async function keep() {
    if (!reading || saving) return;
    setSaving(true);
    try { const { file, url } = await postcard(reading); if (await savePicture(file) === 'hold') setPhoto(url); } finally { setSaving(false); }
  }
  return (
    <main className={styles.page} id="main">
      <Room letters={letters.data} guest={who.data?.kind !== 'google'} settled={letters.data !== undefined || letters.isError || who.isError} opened={opened} onOpen={open} cells={cells} board={<>
        {who.data && <div className={styles.pinnedPass}><Pass who={who.data} avatar={avatar} session={session} /><PaperArt box="0 0 24 24" draw={PINS[0]} className={styles.pin} /></div>}
        {/* (a note pinned only while there is something to say: the hints are the elf's now) */}
        {(session.notice || who.isError || letters.isError || who.isLoading || letters.isLoading) && (
          <div className={`${styles.memo} ${(session.notice || who.isError || letters.isError) ? '' : styles.passing}`}>
            <PaperArt box="0 0 260 300" draw={NOTE} paper={SOFT} fit="none" className={styles.notePaper} />
            <PaperArt box="0 0 24 24" draw={PINS[1]} className={styles.pin} />
            <AnimatePresence>{session.notice && (
              <motion.div className={styles.notice} role="alert" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <p>{session.text}</p>
                <div className={styles.noticeActions}>{session.confirmLabel && <PaperButton tone="red" disabled={session.busy} onClick={session.confirm}>{session.confirmLabel}</PaperButton>}<PaperButton onClick={session.dismiss}>{session.confirmLabel ? '先不要' : '好'}</PaperButton></div>
              </motion.div>
            )}</AnimatePresence>
            {who.isError && <p className={styles.empty}>現在連不上北極郵局，請稍後再試。</p>}
            {(who.isLoading || letters.isLoading) && !session.notice && <p className={styles.empty}>正在打開信箱……</p>}
            {letters.isError && <p className={styles.empty}>信件讀不出來，請稍後再試。</p>}
          </div>
        )}
      </>} />
      {reading && <Reading key={reading.id} wish={reading} drawer={() => cells.current.get(reading.id)?.getBoundingClientRect() ?? null} onClosed={closed} keep={keep} saving={saving} photo={photo} />}
    </main>
  );
}
