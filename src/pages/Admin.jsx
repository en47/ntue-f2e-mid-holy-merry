// /admin: reviewing the letters and writing Santa's replies (docs/ADMIN-REACT.md). Signed in with Google or with the
// admin's email and password (its own session, apart from the visitor's), the account holding the admin claim; three shelves of letters by state, 50 at a time, with "only
// those not yet answered"; each letter can be approved (public ones only), rejected or withdrawn, and answered.
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { explain, useAdminGoogleSignIn, useAdminSession, useAdminSignIn, useAdminSignOut, useLetterActions, useLetters } from '../api/admin.js';
import styles from './Admin.module.css';

const SHELVES = [['pending', '待審核', '新寄來的信。私人信件只能拒絕，不會公開。'], ['approved', '已公開', '這些信都在聖誕樹的隨機庫裡。撤回後會立刻離開，原信保留。'], ['rejected', '未公開', '未公開的信。同意公開過的信可以重新同意，放回隨機庫。']];
const when = at => at ? new Date(at).toLocaleString('zh-TW') : '';

function SignIn() {
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), signIn = useAdminSignIn(), google = useAdminGoogleSignIn();
  const submit = event => { event.preventDefault(); signIn.mutate({ email, password }, { onSettled: () => setPassword('') }); };
  const refused = signIn.data?.state === 'refused' ? signIn.data : google.data?.state === 'refused' ? google.data : null;
  return (
    <form className={styles.card} onSubmit={submit}>
      <h2 className={styles.cardTitle}>管理員登入</h2>
      <button type="button" className={styles.primary} disabled={google.isPending || signIn.isPending} onClick={() => google.mutate()}>{google.isPending ? '登入中……' : '用 Google 登入'}</button>
      {google.isError && <p className={styles.status} role="status">{explain(google.error)}</p>}
      <p className={styles.or}>或用 Email 與密碼</p>
      <label className={styles.field}>Email<input type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} /></label>
      <label className={styles.field}>密碼<input type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} /></label>
      <button className={styles.quiet} disabled={signIn.isPending || google.isPending}>{signIn.isPending ? '登入中……' : '用 Email 登入'}</button>
      {signIn.isError && <p className={styles.status} role="status">{explain(signIn.error)}</p>}
      {refused && <p className={styles.status} role="status">帳號已驗證，但尚未授予管理員權限。請在可信任本機執行初始化工具。此帳號 UID：{refused.uid}</p>}
    </form>
  );
}

function Reply({ wish, actions }) {
  const [text, setText] = useState(wish.reply ?? ''), [open, setOpen] = useState(false), busy = actions.reply.isPending;
  const send = () => actions.reply.mutate({ wish, text }, { onSuccess: () => setOpen(false) });
  if (!open) return <button type="button" className={styles.quiet} onClick={() => setOpen(true)}>{wish.reply ? '修改回信' : '寫回信'}</button>;
  return (
    <div className={styles.reply}>
      <label className={styles.field}>聖誕老人的回信（{text.trim().length} / 600）<textarea rows={5} maxLength={600} value={text} onChange={event => setText(event.target.value)} placeholder={`親愛的${wish.nickname}：`} /></label>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} disabled={busy || !text.trim()} onClick={send}>{busy ? '寄出中……' : '寄出回信'}</button>
        <button type="button" className={styles.quiet} disabled={busy} onClick={() => setOpen(false)}>取消</button>
      </div>
      {actions.reply.isError && <p className={styles.status} role="status">{explain(actions.reply.error)}</p>}
    </div>
  );
}

function Letter({ wish, actions, busy }) {
  const open = wish.visibility === 'public', review = decision => actions.review.mutate({ wish, decision });
  return (
    <motion.li layout className={styles.letter} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0, marginBottom: 0 }}>
      <h3 className={styles.nickname}>{wish.nickname}</h3>
      <p className={styles.meta}>{open ? '同意公開' : '私人信件'} · {when(wish.createdAt)}{wish.reply ? ` · 已回信${wish.replyRead ? '（已讀）' : '（未讀）'}` : ''}</p>
      <p className={styles.content}>{wish.content}</p>
      {wish.reply && <p className={styles.answered}>回信：{wish.reply}</p>}
      <div className={styles.actions}>
        {wish.status === 'pending' && <><button type="button" className={styles.primary} disabled={busy || !open} onClick={() => review('approved')}>核准公開</button><button type="button" className={styles.quiet} disabled={busy} onClick={() => review('rejected')}>拒絕</button></>}
        {wish.status === 'approved' && <button type="button" className={styles.quiet} disabled={busy} onClick={() => { if (confirm(`確定要撤回「${wish.nickname}」的願望嗎？它會立刻從聖誕樹上移除。`)) review('rejected'); }}>撤回公開</button>}
        {wish.status === 'rejected' && <button type="button" className={styles.primary} disabled={busy || !open} onClick={() => review('approved')}>重新同意</button>}
        <Reply wish={wish} actions={actions} />
      </div>
    </motion.li>
  );
}

function Shelves({ emulator }) {
  const [shelf, setShelf] = useState('pending'), [unanswered, setUnanswered] = useState(false);
  const letters = useLetters(shelf, true), actions = useLetterActions(), signOut = useAdminSignOut();
  const all = letters.data?.pages.flatMap(page => page.wishes) ?? [], shown = unanswered ? all.filter(wish => !wish.reply) : all;
  const busy = actions.review.isPending, [, , hint] = SHELVES.find(([id]) => id === shelf);
  return (
    <section className={styles.panel}>
      <div className={styles.bar}>
        <div className={styles.tabs} role="group" aria-label="信件狀態">{SHELVES.map(([id, name]) => <button key={id} type="button" aria-pressed={shelf === id} onClick={() => setShelf(id)}>{name}</button>)}</div>
        <label className={styles.check}><input type="checkbox" checked={unanswered} onChange={event => setUnanswered(event.target.checked)} />只看還沒回信的</label>
        <button type="button" className={styles.quiet} onClick={() => letters.refetch()}>重新整理</button>
        <button type="button" className={styles.quiet} onClick={() => signOut.mutate()}>登出</button>
      </div>
      <p className={styles.hint}>{hint}</p>
      <p className={styles.status} role="status">
        {letters.isLoading ? '正在讀取信件……' : letters.isError ? explain(letters.error, emulator) : actions.review.isError ? explain(actions.review.error, emulator) : busy ? '正在提交審核……' : `${shown.length} 封${unanswered ? '還沒回信的' : ''}信。`}
      </p>
      {/* (a new shelf is a new list; within one, a letter that is decided folds away) */}
      <ul className={styles.list} key={shelf}><AnimatePresence initial={false}>{shown.map(wish => <Letter key={`${wish.ownerUid}/${wish.id}`} wish={wish} actions={actions} busy={busy} />)}</AnimatePresence></ul>
      {letters.hasNextPage && <button type="button" className={styles.quiet} disabled={letters.isFetchingNextPage} onClick={() => letters.fetchNextPage()}>再讀 50 封</button>}
    </section>
  );
}

export default function Admin() {
  const session = useAdminSession();
  useEffect(() => { document.title = '願望審核 — Holy Merry!'; document.body.className = 'admin-page'; document.body.dataset.pageReady = 'page'; const robots = document.createElement('meta'); robots.name = 'robots'; robots.content = 'noindex,nofollow'; document.head.append(robots); return () => robots.remove(); }, []);
  return (
    <main className={styles.page} id="main">
      <h1 className={styles.title}>願望審核</h1>
      {session.isLoading && <p className={styles.status}>正在連線……</p>}
      {session.isError && <p className={styles.status}>Firebase 無法初始化。請確認網路及 Web App 設定後重新整理。</p>}
      {session.data?.state === 'admin' ? <Shelves emulator={session.data.emulator} /> : session.data && <SignIn />}
    </main>
  );
}
