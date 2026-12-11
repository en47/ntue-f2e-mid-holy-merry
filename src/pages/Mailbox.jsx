// /mailbox: inside the North Pole post office (docs/MAILBOX.md). The back wall under a string of bulbs, the window onto
// the snowy village (snow falling in its glass, the sleigh crossing now and then), the title board hung from the beam,
// and the pigeonhole cabinet: each of the visitor's letters stands in a numbered hole of its own, with its postmark for
// where the wish stands (on the tree, waiting, only for Santa) and a red tag once Santa has replied; a little lamp lights
// by a reply still unread, and a reply that came in since the last visit flies in through the window first. On the
// right wall a cork board holds the visitor's North Pole pass and a note; along the front runs the counter, the elf
// behind it (ring the bell and he waves and says something useful), the stamp pad and a bundle of letters, and on its
// front the brass letter slot that leads to the Wish Room to write another. A letter tapped slides out of its hole and
// opens; Santa's reply can be kept as a postcard picture.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import PaperArt from '../components/PaperArt.jsx';
import { Avatar } from '../components/Account/Account.jsx';
import { POST_SIGN_VIEW, SOFT, cabinetBody, namePlate, clerkElf, corkBoard, counterArt, counterBell, cubby, envelopeBody, flake, flap, kraftPass, lampDot, letterBundle, lined, mailSlot, slotFlap, slotLetterIn, slotTag, postBulbs, postSign, postWall, postWindowFrame, postWindowView, pushPin, replySheet, ring, sheet, sleigh, slotLetter, speechBubble, stampPad, wingedLetter } from '../../js/components/north-pole-art.js';
import { tagArt } from '../../js/components/paper-props.js';
import { createSound } from '../../js/components/cabin-sound.js';
import { mountTitleArt } from '../../js/components/title-art.js';
import { savePicture } from '../../js/services/save-picture.js';
import { useAccount, useAvatar, useMyWishes, useReadReply, useSignIn } from '../api/mailbox.js';
import styles from './Mailbox.module.css';

const BOARD = { paper: { scale: .8, grain: .4, shadow: .25, rim: '#f7efe2' }, eager: true }, PINS = [pushPin('#b5443c'), pushPin('#4f7d68')];
const NOTE = sheet('#fffaf0'), REPLIED = tagArt('#ad3c3b', '#87302f');
const MARKS = { tree: ring('#3f6653'), waiting: ring('#b07b18'), secret: ring('#6b5a4e'), pass: ring('#b5443c') };
const day = at => { if (!at) return ''; const date = new Date(at); return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`; };
const short = at => { if (!at) return ''; const date = new Date(at); return `${date.getMonth() + 1}/${date.getDate()}`; };
const stateOf = ({ visibility, status }) => status === 'rejected' || visibility === 'private' ? ['secret', '只給聖誕老人'] : status === 'approved' ? ['tree', '掛在樹上'] : ['waiting', '等待中'];
// (a phone held either way, or a tablet held upright: the room stacks its parts, as Mailbox.module.css does at the same sizes)
const STACKED = '(max-width: 700px), (max-width: 1100px) and (orientation: portrait), (max-height: 500px) and (orientation: landscape)';
const stacked = () => matchMedia(STACKED).matches;
const clamp = (low, value, high) => Math.min(high, Math.max(low, value));
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// What the elf says when the bell is rung, one after another.
const ELF = ['叮！歡迎來到北極郵局。', '插著紅色小卡的信，是聖誕老人回信了。', '回信通常要等上幾天，別著急喔。', '想再寫一封？櫃台前面有投信口。'];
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

const SIGN_GAP = 46;
// How many pigeonholes, wherever the page is open (docs/MAILBOX.md): as many across as fit at about CELL wide (3 to 8 when
// the room is stacked, 3 to 6 beside the window and the cork board), and as many rows as there is room for under the
// hanging sign on a computer (2 to 4; letters past them scroll in the cabinet), 2 on a phone or an upright tablet.
const CELL = { stacked: 120, wide: 95 };
function Room({ letters, opened, board, onOpen }) {
  const [upright, setUpright] = useState(stacked), [grid, setGrid] = useState(() => (stacked() ? { columns: 3, rows: 2 } : { columns: 6, rows: 3 })), [talk, setTalk] = useState(null), [waving, setWaving] = useState(false), [flight, setFlight] = useState(null), [landed, setLanded] = useState(null);
  const sound = useRef(null), room = useRef(null), glass = useRef(null), cells = useRef(new Map()), said = useRef(0), quiet = useRef(null);
  const sign = useRef(null), shelf = useRef(null), plate = useRef(null), list = useRef(null);
  // (turning a tablet over changes the layout)
  useEffect(() => { const query = matchMedia(STACKED), turn = () => setUpright(query.matches); query.addEventListener('change', turn); return () => query.removeEventListener('change', turn); }, []);
  // Count the pigeonholes from the room as it is now, and again whenever it changes size.
  useLayoutEffect(() => {
    if (!room.current || !list.current || !shelf.current || !plate.current || !sign.current) return undefined;
    const fit = () => {
      const look = getComputedStyle(list.current), width = list.current.clientWidth, across = parseFloat(look.columnGap) || 0, down = parseFloat(look.rowGap) || 0;
      if (!width) return;
      const columns = upright ? clamp(3, Math.round(width / CELL.stacked), 8) : clamp(3, Math.round(width / CELL.wide), 6);
      const cell = (width - across * (columns - 1)) / columns * (upright ? 84 : 92) / 120;
      let rows = 2;
      if (!upright) {
        // the cabinet stands on the counter; above its name plate the sign needs its own height, SIGN_GAP, and its highest
        // place (the room's CSS: clamp(1.6rem, 6cqh, 3rem) from the top)
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16, box = room.current.getBoundingClientRect(), cabinet = shelf.current.getBoundingClientRect();
        const highest = clamp(1.6 * rem, .06 * box.height, 3 * rem) + sign.current.offsetHeight + SIGN_GAP, above = cabinet.top - plate.current.getBoundingClientRect().top;
        const space = cabinet.bottom - box.top - (shelf.current.offsetHeight - list.current.offsetHeight) - above - highest;
        rows = clamp(2, Math.floor((space + down) / (cell + down)), 4);
      }
      list.current.style.setProperty('--shown', `${Math.floor(rows * cell + (rows - 1) * down) + 1}px`);
      setGrid(old => (old.columns === columns && old.rows === rows ? old : { columns, rows }));
    };
    fit();
    const watch = new ResizeObserver(fit); watch.observe(room.current); watch.observe(sign.current);
    return () => watch.disconnect();
  }, [upright]);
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
  useEffect(() => () => { sound.current?.destroy(); clearTimeout(quiet.current); }, []);
  const { columns, rows } = grid, count = letters?.length ?? 0;
  const slots = Array.from({ length: Math.max(columns * rows, Math.ceil(count / columns) * columns) }, (_, i) => letters?.[i] ?? null);
  // The bell: a ding, the elf waves, and says the next useful thing.
  const ringBell = () => {
    (sound.current ??= createSound()).play('ding'); setWaving(false); requestAnimationFrame(() => setWaving(true));
    setTalk(ELF[said.current++ % ELF.length]); clearTimeout(quiet.current); quiet.current = setTimeout(() => setTalk(null), 4200);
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
      <PaperArt box="0 0 1600 900" draw={postWall} paper={SOFT} fit="xMidYMin slice" className={styles.wall} />
      <PaperArt box="0 0 1600 900" draw={postBulbs} fit="xMidYMin slice" className={styles.bulbs} />
      {/* (the view, then what flies past in the glass, then the frame over both: the sleigh goes behind the frame) */}
      <div className={styles.window} aria-hidden="true">
        <PaperArt box="0 0 300 384" draw={postWindowView} paper={SOFT} className={styles.fill} />
        <div className={styles.glass} ref={glass}>
          {Array.from({ length: 7 }, (_, i) => <PaperArt key={i} box="0 0 40 40" draw={flake} className={styles.glassFlake} />)}
          <PaperArt box="0 0 200 64" draw={sleigh} className={styles.sleigh} />
        </div>
        <PaperArt box="0 0 300 384" draw={postWindowFrame} paper={SOFT} className={styles.fill} />
      </div>
      <div className={styles.board} ref={sign}>
        <PaperArt box={POST_SIGN_VIEW.join(' ')} draw={postSign} paper={BOARD} className={styles.signPaper} />
        <h1 className={styles.title} lang="en" ref={node => { if (node && !node.querySelector('.title-art')) { node.textContent = 'My Mailbox'; mountTitleArt(node, 'my-mailbox'); } }} />
      </div>
      <div className={styles.cabinet} ref={shelf}>
        <PaperArt box="0 0 600 400" draw={cabinetBody} paper={SOFT} fit="none" className={styles.fill} />
        <div className={styles.plate} aria-hidden="true" ref={plate}><PaperArt box="0 0 360 64" draw={namePlate} paper={SOFT} fit="none" className={styles.fill} /><span className={styles.plateText} lang="en">NORTH POLE POST</span></div>
        <ul className={styles.slots} aria-label="我的信" ref={list} style={{ '--columns': columns }}>
          {slots.map((wish, i) => (
            <li key={wish?.id ?? `empty${i}`} className={`${styles.cell} ${wish ? '' : styles.vacant}`} ref={node => { if (wish && node) cells.current.set(wish.id, node); }}>
              <PaperArt box="0 0 120 90" draw={cubby} fit="none" className={styles.fill} />
              {wish && opened !== wish.id && <SlotLetter wish={wish} index={i} hideFlag={flight?.id === wish.id} popFlag={landed === wish.id} onOpen={() => onOpen(wish)} />}
              <span className={styles.cellNo} aria-hidden="true">{i + 1}</span>
              {wish?.reply && !wish.replyRead && flight?.id !== wish.id && <PaperArt box="0 0 24 24" draw={lampDot} className={styles.lamp} />}
            </li>
          ))}
        </ul>
      </div>
      <div className={styles.cork}>
        <PaperArt box="0 0 300 380" draw={corkBoard} paper={SOFT} fit="none" className={styles.fill} />
        <div className={styles.pinned}>{board}</div>
      </div>
      <PaperArt box="0 0 160 200" draw={clerkElf} paper={SOFT} className={`${styles.elf} ${waving ? styles.waving : ''}`} />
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
        <a className={styles.mailSlot} href="/wish" aria-label="投信口：再寫一封信給聖誕老人">
          <PaperArt box="0 0 200 120" draw={mailSlot} paper={SOFT} className={styles.fill} />
          <PaperArt box="0 0 200 120" draw={slotLetterIn} paper={SOFT} className={`${styles.fill} ${styles.slotIn}`} />
          <PaperArt box="0 0 200 120" draw={slotFlap} paper={SOFT} className={styles.fill} />
          <span className={styles.slotWord} aria-hidden="true" lang="en">LETTERS</span>
          <span className={styles.slotTag} aria-hidden="true"><PaperArt box="0 0 150 64" draw={slotTag} paper={SOFT} className={styles.fill} /><span className={styles.tagWords}>寫一封新信</span></span>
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
// A letter in its pigeonhole: the envelope standing up, its postmark for where the wish stands, the day it was sent,
// and a red tag sticking up once Santa has replied (bobbing until it is read; popping up as a new one lands).
function SlotLetter({ wish, index, hideFlag, popFlag, onOpen }) {
  const [mark, label] = stateOf(wish), unread = wish.reply && !wish.replyRead;
  return (
    <motion.button type="button" layoutId={`letter-${wish.id}`} className={`${styles.slotLetter} ${unread ? styles.unread : ''}`} onClick={onOpen} initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: .3 + index * .05, type: 'spring', stiffness: 240, damping: 22 }}
      aria-label={`${day(wish.createdAt)} 的信，${label}${wish.reply ? (unread ? '，聖誕老人回信了，還沒讀' : '，聖誕老人回信了') : ''}`}>
      <PaperArt box="0 0 100 80" draw={slotLetter} paper={SOFT} className={styles.fill} />
      <span className={`${styles.slotMark} ${styles[mark]}`}><PaperArt box="0 0 120 120" draw={MARKS[mark]} className={styles.fill} /></span>
      <span className={styles.slotDay}>{short(wish.createdAt)}</span>
      {wish.reply && !hideFlag && (
        <motion.span className={styles.flag} initial={popFlag ? { scale: 0, rotate: -40 } : false} animate={{ scale: 1, rotate: -12 }} transition={{ type: 'spring', stiffness: 320, damping: 14 }}>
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
        <p className={styles.passNote}>{google ? '你的信和聖誕老人的回信都保存在帳號裡，換手機登入也看得到。' : '用 Google 登入，信就會保存在帳號裡，換手機也看得到。我們不保存你的 email。'}</p>
        {!google && <button type="button" className={styles.go} disabled={session.busy} onClick={session.start}>{session.busy ? '登入中……' : '用 Google 登入'}</button>}
      </div>
      {google && <span className={styles.stamp}><PaperArt box="0 0 120 120" draw={MARKS.pass} className={styles.fill} /><span className={styles.stampText}>已登記</span></span>}
    </section>
  );
}
function Envelope({ wish, open, onToggle, index }) {
  const [mark, label] = stateOf(wish), unread = wish.reply && !wish.replyRead;
  return (
    <motion.article layout className={`${styles.envelope} ${open ? styles.open : ''} ${unread ? styles.unread : ''}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * .06, layout: { type: 'spring', stiffness: 260, damping: 28 } }}>
      <button type="button" className={styles.front} aria-expanded={open} aria-label={`${day(wish.createdAt)} 的信，${label}${wish.reply ? '，聖誕老人回信了' : ''}`} onClick={onToggle}>
        <PaperArt box="0 0 360 220" draw={envelopeBody} paper={SOFT} fit="none" className={styles.layer} />
        <PaperArt box="0 0 360 220" draw={flap} paper={SOFT} fit="none" className={`${styles.layer} ${styles.flap}`} />
        <span className={styles.words}><span className={styles.to} lang="en">To: Santa Claus, North Pole</span><span className={styles.from}>From {wish.nickname}・{day(wish.createdAt)}</span></span>
        <span className={`${styles.postmark} ${styles[mark]}`}><PaperArt box="0 0 120 120" draw={MARKS[mark]} className={styles.fill} /><span className={styles.postmarkText}>{label}</span></span>
        {wish.reply && <span className={styles.replied}><PaperArt box="0 0 240 90" draw={REPLIED} fit="none" className={styles.fill} /><span className={styles.repliedText} lang="en">Santa replied</span></span>}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div className={styles.inside} key="inside" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            <motion.div className={`${styles.sheet} ${styles.mine}`} initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: .15, type: 'spring', stiffness: 220, damping: 22 }}>
              <PaperArt box="0 0 300 360" draw={lined} paper={SOFT} fit="none" className={styles.sheetPaper} />
              <p className={styles.head} lang="en">Dear Santa,</p><p className={styles.text}>{wish.content}</p><p className={styles.sign}>—— {wish.nickname}</p>
            </motion.div>
            {wish.reply ? (
              <motion.div className={`${styles.sheet} ${styles.reply}`} initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: .4, type: 'spring', stiffness: 220, damping: 22 }}>
                <PaperArt box="0 0 300 360" draw={replySheet} paper={SOFT} fit="none" className={styles.sheetPaper} />
                <p className={styles.head} lang="en">Dear {wish.nickname},</p><p className={styles.text}>{wish.reply}</p><p className={`${styles.sign} ${styles.santa}`} lang="en">Santa</p>
              </motion.div>
            ) : <p className={styles.wait}>聖誕老人還在讀這封信。回信到了，信封上會插一張紅色小卡。</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}
export default function Mailbox() {
  const who = useAccount(), letters = useMyWishes(who.data?.uid), read = useReadReply(who.data?.uid), session = useSignIn(), avatar = useAvatar(who.data);
  const [opened, setOpened] = useState(null), [photo, setPhoto] = useState(null), [saving, setSaving] = useState(false);
  useEffect(() => { document.title = '我的信箱 — Holy Merry!'; document.body.className = 'mailbox-page'; document.body.dataset.pageReady = 'page'; }, []);
  const close = () => { setOpened(null); setPhoto(null); };
  useEffect(() => { if (!opened) return; const shut = event => { if (event.key === 'Escape') close(); }; addEventListener('keydown', shut); return () => removeEventListener('keydown', shut); }, [opened]);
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
      <Room letters={letters.data} opened={opened} onOpen={open} board={<>
        {who.data && <div className={styles.pinnedPass}><Pass who={who.data} avatar={avatar} session={session} /><PaperArt box="0 0 24 24" draw={PINS[0]} className={styles.pin} /></div>}
        <div className={styles.memo}>
          <PaperArt box="0 0 260 300" draw={NOTE} paper={SOFT} fit="none" className={styles.notePaper} />
          <PaperArt box="0 0 24 24" draw={PINS[1]} className={styles.pin} />
          <AnimatePresence>{session.notice && (
            <motion.div className={styles.notice} role="alert" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <p>{session.text}</p>
              <div className={styles.noticeActions}>{session.confirmLabel && <button type="button" className={styles.go} disabled={session.busy} onClick={session.confirm}>{session.confirmLabel}</button>}<button type="button" className={styles.quiet} onClick={session.dismiss}>{session.confirmLabel ? '先不要' : '好'}</button></div>
            </motion.div>
          )}</AnimatePresence>
          {who.isError && <p className={styles.empty}>現在連不上北極郵局，請稍後再試。</p>}
          {(who.isLoading || letters.isLoading) && <p className={styles.empty}>正在打開信箱……</p>}
          {letters.isError && <p className={styles.empty}>信件讀不出來，請稍後再試。</p>}
          {letters.data?.length === 0 && <p className={styles.empty}>信箱還是空的。從櫃台前面的投信口，寫第一封信給聖誕老人吧！</p>}
          {letters.data?.length > 0 && <p className={styles.empty}>你的信都插在信格裡。插著紅色小卡的，是聖誕老人回信了；亮著小燈的還沒讀。</p>}
        </div>
      </>} />
      <AnimatePresence>
        {reading && (
          <motion.div className={styles.reading} key="reading" role="dialog" aria-modal="true" aria-label="讀信" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={event => { if (event.target === event.currentTarget) close(); }}>
            <div className={styles.readingCard}>
              <motion.div layoutId={`letter-${reading.id}`} className={styles.lift} transition={{ type: 'spring', stiffness: 200, damping: 26 }}>
                <Envelope wish={reading} index={0} open onToggle={close} />
              </motion.div>
              {photo ? (
                <div className={styles.photo}>
                  <img src={photo} alt="聖誕老人回信的明信片" />
                  <p>長按圖片，選「加入照片」就能存到手機</p>
                </div>
              ) : null}
              <div className={styles.readingActions}>
                {reading.reply && !photo && <button type="button" className={styles.go} disabled={saving} onClick={keep}>{saving ? '做明信片中……' : '把回信存成明信片'}</button>}
                <button type="button" className={`${styles.quiet} ${styles.putBack}`} ref={node => node?.focus({ preventScroll: true })} onClick={close}>放回信格</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
