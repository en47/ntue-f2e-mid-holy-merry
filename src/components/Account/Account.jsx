// The avatar at the top right (docs/MAILBOX.md): a round paper badge (a pale snowman with Sign in under it for a guest; the
// visitor's own avatar once signed in, with a red dot when Santa has replied and it is not read). Pressed, a paper card
// hangs from it on two strings: who they are, 我的信箱 (and how many new replies), 換頭像 (six paper avatars), 登出 —
// or, for a guest, 用 Google 登入.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import PaperArt from '../PaperArt.jsx';
import { AVATARS, AVATAR_NAMES, PAPER, SMALL, SOFT, sheet } from '../../../js/components/north-pole-art.js';
import { knownVisitor, useAccount, useAvatar, useMyWishes, useSaveAvatar, useSignIn } from '../../api/mailbox.js';
import { isAdminDevice } from '../../api/adminDevice.js';
import { closeCard, toggleCard } from '../../store/accountSlice.js';
import { closeMenu, showInfo } from '../../store/uiSlice.js';
import styles from './Account.module.css';

const CARD = sheet();
// (drawn with 6 to spare on every side, and the picture let out as far, so the paper disc's shadow is never cut off)
export function Avatar({ id, guest = false, className = '' }) {
  return <PaperArt box="-6 -6 112 112" draw={AVATARS[id] ?? AVATARS.snowman} paper={PAPER} className={`${className} ${styles.bleed} ${guest ? styles.guest : ''}`} />;
}
function Row({ icon, children, badge, onClick, href, disabled = false }) {
  const inside = <><PaperArt box="0 0 40 40" draw={SMALL[icon]} className={styles.icon} /><span>{children}</span>{badge ? <b className={styles.badge}>{badge}</b> : null}</>;
  return href ? <a className={styles.row} href={href}>{inside}</a> : <button type="button" className={styles.row} onClick={onClick} disabled={disabled}>{inside}</button>;
}
export default function Account() {
  const open = useSelector(state => state.account.cardOpen), dispatch = useDispatch(), { pathname } = useLocation();
  const who = useAccount(open || knownVisitor() || pathname === '/mailbox'), google = who.data?.kind === 'google';
  // Firebase is still waking (fetched only now): signing in waits for it, or a phone blocks the sign-in window.
  const waiting = !who.data && !who.isError;
  const letters = useMyWishes(who.data?.uid), unread = letters.data?.filter(wish => wish.reply && !wish.replyRead).length ?? 0;
  const avatar = useAvatar(who.data), save = useSaveAvatar(who.data?.uid), session = useSignIn(), [picking, setPicking] = useState(false), [hop, setHop] = useState(0);
  const root = useRef(null), card = useRef(null);
  // The card hangs under the avatar, as near the middle as the screen allows; its two strings come down from either
  // side of the avatar's middle wherever the card had to move to.
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const node = card.current, button = root.current?.querySelector('button'); if (!node || !button) return;
      const face = button.getBoundingClientRect(), holder = root.current.getBoundingClientRect(), width = node.offsetWidth, middle = face.left + face.width / 2;
      const left = Math.min(innerWidth - width - 8, Math.max(8, middle - width / 2));
      node.style.left = `${left - holder.left}px`; node.style.right = 'auto'; node.style.setProperty('--hang', `${middle - left}px`);
    };
    place(); addEventListener('resize', place); return () => removeEventListener('resize', place);
  }, [open]);
  useEffect(() => { dispatch(closeCard()); }, [pathname, dispatch]);
  useEffect(() => { if (!open) { setPicking(false); session.dismiss(); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    const away = event => { if (!root.current?.contains(event.target)) dispatch(closeCard()); }, key = event => { if (event.key === 'Escape') dispatch(closeCard()); };
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', key); };
  }, [open, dispatch]);
  const choose = id => { save.mutate(id); setPicking(false); setHop(n => n + 1); };
  return (
    <div className={styles.account} ref={root}>
      <motion.button key={hop} type="button" className={`${styles.button} ${google ? '' : styles.isGuest}`} aria-expanded={open} aria-label={google ? `我的帳號：${who.data.name || '已登入'}` : '登入或我的信箱'}
        onClick={() => { dispatch(closeMenu()); dispatch(toggleCard()); }} initial={hop ? { y: -8, rotate: -6 } : false} animate={{ y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 12 }}>
        <Avatar id={avatar} guest={!google} className={styles.face} />
        {unread > 0 && <i className={styles.dot} aria-label={`${unread} 封新回信`} />}
      </motion.button>
      <AnimatePresence>
        {open && (
          <motion.div ref={card} className={styles.card} role="dialog" aria-label="我的帳號" initial={{ opacity: 0, y: -18, rotate: -3 }} animate={{ opacity: 1, y: 0, rotate: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ type: 'spring', stiffness: 380, damping: 16 }}>
            <PaperArt box="0 0 260 300" draw={CARD} paper={SOFT} fit="none" className={styles.paper} />
            <i className={`${styles.string} ${styles.left}`} /><i className={`${styles.string} ${styles.right}`} />
            <div className={styles.top}>
              <Avatar id={avatar} guest={!google} className={styles.big} />
              <div><p className={styles.name}>{google ? who.data.name || '朋友' : '訪客'}</p><p className={styles.sub}>{google ? '已登記・North Pole Pass' : '登入後，信會保存在帳號裡'}</p></div>
            </div>
            {session.notice ? (
              <div className={styles.notice} role="alert"><p>{session.text}</p>
                <div className={styles.noticeActions}>{session.confirmLabel && <button type="button" className={styles.primary} disabled={session.busy} onClick={session.confirm}>{session.confirmLabel}</button>}<button type="button" className={styles.quiet} onClick={session.dismiss}>{session.confirmLabel ? '先不要' : '好'}</button></div>
              </div>
            ) : picking ? (
              <div className={styles.grid} role="group" aria-label="選一個頭像">
                {Object.keys(AVATARS).map(id => <button key={id} type="button" className={`${styles.pick} ${id === avatar ? styles.on : ''}`} aria-label={AVATAR_NAMES[id]} aria-pressed={id === avatar} onClick={() => choose(id)}><Avatar id={id} className={styles.pickFace} /></button>)}
              </div>
            ) : (
              <div className={styles.list}>
                <Row icon="mail" href="/mailbox" badge={unread ? `${unread} 封新回信` : ''}>我的信箱</Row>
                {google ? <><Row icon="face" onClick={() => setPicking(true)}>換頭像</Row><Row icon="door" onClick={session.askSignOut}>登出</Row></>
                  // (only once the account is known: Firebase is fetched when the card opens, and a phone blocks a sign-in window
                  // that opens a moment after the tap)
                  : <Row icon="google" onClick={session.start} disabled={waiting || session.busy}>{waiting ? '準備中……' : session.busy ? '登入中……' : '用 Google 登入'}</Row>}
                {/* (only on a browser an admin has signed in on, docs/ADMIN-REACT.md) */}
                {isAdminDevice() && <Row icon="key" href="/admin">管理頁</Row>}
              </div>
            )}
            {/* (a phone has no footer: its three notes and the year are at the foot of this card, docs/TAB-BAR.md) */}
            <div className={styles.foot} lang="en">
              <div className={styles.notes}>{[['accessibility', 'Site Accessibility'], ['faq', 'FAQ'], ['contact', 'Contact us']].map(([topic, text]) => (
                <button key={topic} type="button" onClick={() => { dispatch(closeCard()); dispatch(showInfo(topic)); }}>{text}</button>
              ))}</div>
              <small className={styles.year}>© 2026 Holy Merry!</small>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
