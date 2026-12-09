// /mailbox: the North Pole post office (docs/MAILBOX.md). A paper post office in a snowy village (Santa's sleigh
// crossing the sky now and then, letters with little wings flying in); the visitor's North Pole pass (sign in with
// Google to keep the letters, on any device); and their letters, each an airmail envelope with a postmark for where it
// stands (on the tree, waiting, only for Santa) and a red tag when Santa has replied. Opening one lifts the flap and the
// two letters slide out: theirs, and Santa's reply (marked read). Nothing to show yet: an empty mailbox and an elf with
// a sign to the Wish Room.
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import PaperArt from '../components/PaperArt.jsx';
import { Avatar } from '../components/Account/Account.jsx';
import { PAPER, SOFT, emptyBox, envelopeBody, flake, flap, kraftPass, lined, postOffice, replySheet, ring, sleigh, villageStrip, wingedLetter } from '../../js/components/north-pole-art.js';
import { tagArt } from '../../js/components/paper-props.js';
import { useAccount, useAvatar, useMyWishes, useReadReply, useSignIn } from '../api/mailbox.js';
import styles from './Mailbox.module.css';

const SIGN = tagArt('#6f4e3a', '#4f3627'), REPLIED = tagArt('#ad3c3b', '#87302f');
const MARKS = { tree: ring('#3f6653'), waiting: ring('#b07b18'), secret: ring('#6b5a4e'), pass: ring('#b5443c') };
const day = at => { if (!at) return ''; const date = new Date(at); return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`; };
const stateOf = ({ visibility, status }) => status === 'rejected' || visibility === 'private' ? ['secret', '只給聖誕老人'] : status === 'approved' ? ['tree', '掛在樹上'] : ['waiting', '等待中'];
const phone = () => matchMedia('(max-width: 700px)').matches;

function Scene() {
  const [narrow] = useState(phone);
  return (
    <section className={styles.hero} aria-label="北極郵局">
      <PaperArt box={narrow ? '150 -90 500 450' : '0 -150 800 510'} draw={postOffice} paper={SOFT} fit="xMidYMax meet" className={styles.heroArt} />
      <div className={styles.sky} aria-hidden="true">
        <PaperArt box="0 0 200 64" draw={sleigh} className={styles.sleigh} />
        <PaperArt box="0 0 80 50" draw={wingedLetter} className={`${styles.flyer} ${styles.flyerLeft}`} />
        <PaperArt box="0 0 80 50" draw={wingedLetter} className={`${styles.flyer} ${styles.flyerRight}`} />
      </div>
      <div className={styles.board}><PaperArt box="0 0 240 90" draw={SIGN} fit="none" className={styles.signPaper} /><h1 className={styles.title} lang="en">My Mailbox</h1></div>
    </section>
  );
}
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
  const [opened, setOpened] = useState(null);
  useEffect(() => { document.title = '我的信箱 — Holy Merry!'; document.body.className = 'mailbox-page'; document.body.dataset.pageReady = 'page'; }, []);
  const toggle = wish => { const next = opened === wish.id ? null : wish.id; setOpened(next); if (next && wish.reply && !wish.replyRead) read.mutate(wish.id); };
  return (
    <main className={styles.page} id="main">
      <div className={styles.snow} aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <PaperArt key={i} box="0 0 40 40" draw={flake} className={styles.flake} />)}</div>
      <Scene />
      <p className={styles.lead}>寄給聖誕老人的信，和他的回信，都在北極郵局替你保管。</p>
      {who.isError && <p className={styles.empty}>現在連不上北極郵局，請稍後再試。</p>}
      {/* (a desktop lays the pass beside the letters, kept in view as they scroll; a phone keeps them one under the other) */}
      <div className={styles.desk}>
      <div className={styles.side}>
      {who.data && <Pass who={who.data} avatar={avatar} session={session} />}
      <AnimatePresence>{session.notice && (
        <motion.div className={styles.notice} role="alert" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
          <p>{session.text}</p>
          <div className={styles.noticeActions}>{session.confirmLabel && <button type="button" className={styles.go} disabled={session.busy} onClick={session.confirm}>{session.confirmLabel}</button>}<button type="button" className={styles.quiet} onClick={session.dismiss}>{session.confirmLabel ? '先不要' : '好'}</button></div>
        </motion.div>
      )}</AnimatePresence>
      </div>
      <section className={styles.letters} aria-label="我的信">
        {(who.isLoading || letters.isLoading) && <p className={styles.empty}>正在打開信箱……</p>}
        {letters.isError && <p className={styles.empty}>信件讀不出來，請稍後再試。</p>}
        {letters.data?.length === 0 && (
          <div className={styles.none}>
            <PaperArt box="0 0 240 240" draw={emptyBox} className={styles.noneArt}><a className={styles.noneSign} href="/wish">寫第一封信</a></PaperArt>
            <p className={styles.empty}>信箱還是空的。到 <a href="/wish">Wish Room</a> 寫一封信給聖誕老人吧！</p>
          </div>
        )}
        {letters.data?.map((wish, index) => <Envelope key={wish.id} wish={wish} index={index} open={opened === wish.id} onToggle={() => toggle(wish)} />)}
      </section>
      </div>
      <PaperArt box="0 0 1600 160" draw={villageStrip} paper={SOFT} fit="xMidYMax slice" className={styles.village} />
    </main>
  );
}
