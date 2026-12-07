// /mailbox: the visitor's own letters to Santa and his replies (docs/MAILBOX.md). Anyone may read theirs here; signing
// in with Google keeps them (on any device) — the visitor's pass to the North Pole. Letters open one at a time; a reply
// is marked read when its letter is opened. The list moves aside as one opens (Framer Motion layout animation).
import { useEffect, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { useAccount, useAccountActions, useMyWishes, useReadReply } from '../api/mailbox.js';
import styles from './Mailbox.module.css';

const day = at => { if (!at) return ''; const date = new Date(at); return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`; };
function stateOf({ visibility, status }) {
  if (status === 'rejected') return ['只給聖誕老人', styles.quiet];
  if (visibility === 'private') return ['只給聖誕老人', styles.quiet];
  return status === 'approved' ? ['掛在聖誕樹上', styles.public] : ['等聖誕老人看過再掛上樹', styles.waiting];
}

function Pass({ who, onSignIn, onSignOut, busy }) {
  const google = who.kind === 'google';
  return (
    <section className={styles.pass} aria-labelledby="pass-title">
      <p className={styles.passStamp} aria-hidden="true">North Pole Pass</p>
      <h2 id="pass-title" className={styles.passTitle}>{google ? `${who.name || '朋友'}，歡迎回來！` : '現在是訪客身分'}</h2>
      <p className={styles.passText}>{google ? '你的信和聖誕老人的回信都保存在你的帳號裡，換一支手機登入也看得到。' : '用 Google 登入，信就會保存在你的帳號裡，換手機也看得到。我們不會保存你的 email。'}</p>
      <button type="button" className={google ? styles.secondary : styles.primary} disabled={busy} onClick={google ? onSignOut : onSignIn}>{google ? '登出' : '用 Google 登入'}</button>
    </section>
  );
}

function Notice({ notice, onClose, onConfirm, busy }) {
  if (!notice) return null;
  const text = {
    blocked: 'LINE、Instagram、Facebook 裡面沒辦法用 Google 登入。請點右上角的「⋯」，選「用瀏覽器開啟」（Safari 或 Chrome），再登入一次。',
    conflict: `這個 Google 帳號已經有自己的信了。這支裝置上還有 ${notice.unsaved ?? 0} 封信沒有保存，切換之後就看不到了；已經公開的信，還是會掛在聖誕樹上。`,
    signOut: '登出後，這支裝置會變成新的訪客。你的信都還在帳號裡，再登入就會回來。',
    failed: '登入沒有成功，請稍後再試一次。',
  }[notice.kind];
  const confirm = { conflict: '切換到這個帳號', signOut: '登出' }[notice.kind];
  return (
    <motion.div className={styles.notice} role="alertdialog" aria-live="polite" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
      <p>{text}</p>
      <div className={styles.noticeActions}>
        {confirm && <button type="button" className={styles.primary} disabled={busy} onClick={onConfirm}>{confirm}</button>}
        <button type="button" className={styles.secondary} onClick={onClose}>{confirm ? '先不要' : '好'}</button>
      </div>
    </motion.div>
  );
}

function Letter({ wish, open, onToggle }) {
  const [label, tone] = stateOf(wish), unread = wish.reply && !wish.replyRead;
  return (
    <motion.article layout className={`${styles.letter} ${open ? styles.open : ''}`} transition={{ layout: { type: 'spring', stiffness: 260, damping: 28 } }}>
      <motion.button layout="position" type="button" className={styles.letterHead} aria-expanded={open} onClick={onToggle}>
        <span className={styles.date}>{day(wish.createdAt)}</span>
        <span className={`${styles.tag} ${tone}`}>{label}</span>
        {wish.reply && <span className={styles.replied}>{unread && <i className={styles.dot} aria-label="未讀" />}聖誕老人回信了</span>}
      </motion.button>
      <motion.p layout="position" className={styles.from}>From {wish.nickname}</motion.p>
      <motion.p layout="position" className={`${styles.content} ${open ? '' : styles.clamped}`}>{wish.content}</motion.p>
      <AnimatePresence initial={false}>
        {open && wish.reply && (
          <motion.div className={styles.reply} key="reply" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
            <p className={styles.replyHead} lang="en">Dear {wish.nickname},</p>
            <p className={styles.replyText}>{wish.reply}</p>
            <p className={styles.replySign}>—— 聖誕老人 {day(wish.repliedAt)}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}

export default function Mailbox() {
  const who = useAccount(), letters = useMyWishes(who.data?.uid), read = useReadReply(who.data?.uid), actions = useAccountActions();
  const [opened, setOpened] = useState(null), [notice, setNotice] = useState(null);
  useEffect(() => { document.title = '我的信箱 — Holy Merry!'; document.body.className = 'mailbox-page'; }, []);
  const toggle = wish => { const next = opened === wish.id ? null : wish.id; setOpened(next); if (next && wish.reply && !wish.replyRead) read.mutate(wish.id); };
  async function signIn() {
    setNotice(null);
    try {
      const result = await actions.signIn.mutateAsync();
      if (result.blocked) setNotice({ kind: 'blocked' });
      else if (result.conflict) setNotice({ kind: 'conflict', unsaved: result.unsaved, credential: result.credential });
    } catch { setNotice({ kind: 'failed' }); }
  }
  async function confirm() {
    if (notice.kind === 'conflict') await actions.switchTo.mutateAsync(notice.credential);
    if (notice.kind === 'signOut') await actions.signOut.mutateAsync();
    setNotice(null); setOpened(null);
  }
  const busy = actions.signIn.isPending || actions.switchTo.isPending || actions.signOut.isPending;
  return (
    <main className={styles.page} id="main">
      <header className={styles.head}>
        <h1 className={styles.title} lang="en">My Mailbox</h1>
        <p className={styles.lead}>寄給聖誕老人的信，和他的回信。</p>
      </header>
      {who.isError && <p className={styles.empty}>現在連不上北極郵局，請稍後再試。</p>}
      {who.data && <Pass who={who.data} busy={busy} onSignIn={signIn} onSignOut={() => setNotice({ kind: 'signOut' })} />}
      <AnimatePresence>{notice && <Notice key={notice.kind} notice={notice} busy={busy} onClose={() => setNotice(null)} onConfirm={confirm} />}</AnimatePresence>
      <section className={styles.list} aria-label="我的信">
        {(who.isLoading || letters.isLoading) && <p className={styles.empty}>正在打開信箱……</p>}
        {letters.isError && <p className={styles.empty}>信件讀不出來，請稍後再試。</p>}
        {letters.data?.length === 0 && <p className={styles.empty}>還沒有信。到 <a href="/wish">Wish Room</a> 寫一封給聖誕老人吧！</p>}
        <LayoutGroup>{letters.data?.map(wish => <Letter key={wish.id} wish={wish} open={opened === wish.id} onToggle={() => toggle(wish)} />)}</LayoutGroup>
      </section>
    </main>
  );
}
