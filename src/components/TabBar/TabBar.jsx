// The phone's tab bar (docs/TAB-BAR.md): held upright, the six pages sit in a cream paper strip at the foot of the
// screen, each with its little picture (the same as the menu's) and its name; the page you are on is lifted, in red,
// with a red bookmark clipped over it that slides to the next page you open (Framer Motion's layoutId). It slides away
// where the screen is the work itself (the market's workshop, inside Santa's house: the page may then use the room it
// leaves) and while a keyboard is up; it comes back after. A desktop, or a phone on its side, keeps its own menu.
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useLocation } from 'react-router-dom';
import PaperArt from '../PaperArt.jsx';
import { ICONS, PAPER, tabMark, tabStrip } from '../../../js/components/north-pole-art.js';
import { PAGES } from '../SiteHeader/pages.js';
import styles from './TabBar.module.css';

const STRIP = { paper: { scale: .6, grain: .45, shadow: .3, rim: '#f7efe2' }, eager: true };
// The screens that are all work: the market's workshop open, Santa's house walked into.
const AWAY = '.vending[data-mode="workshop"], #cabin-stage[data-view]:not([data-view="outside"])';
const typing = node => node?.matches?.('input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]), textarea, select, [contenteditable="true"]');

export default function TabBar() {
  const here = useLocation().pathname.replace(/\/+$/, '') || '/';
  const [away, setAway] = useState(false), [writing, setWriting] = useState(false);
  useEffect(() => {
    const look = () => setAway(Boolean(document.querySelector(AWAY)));
    const watch = new MutationObserver(look); watch.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-mode', 'data-view'], childList: true });
    let later = 0;
    const focus = event => setWriting(typing(event.target)), blur = () => { clearTimeout(later); later = setTimeout(() => setWriting(typing(document.activeElement)), 0); };
    document.addEventListener('focusin', focus); document.addEventListener('focusout', blur);
    look();
    return () => { watch.disconnect(); clearTimeout(later); document.removeEventListener('focusin', focus); document.removeEventListener('focusout', blur); };
  }, []);
  // (away, the page has the bar's room back: the page heights in the stylesheets take var(--tabbar) off the screen)
  useEffect(() => { if (away) document.body.dataset.tabbar = 'away'; else delete document.body.dataset.tabbar; return () => { delete document.body.dataset.tabbar; }; }, [away]);
  if (here === '/admin') return null;
  const hidden = away || writing;
  return (
    <motion.nav className={styles.bar} aria-label="頁面" inert={hidden || undefined} aria-hidden={hidden || undefined}
      initial={false} animate={{ y: hidden ? '120%' : '0%' }} transition={{ type: 'spring', stiffness: 380, damping: 34 }}>
      <PaperArt box="0 0 400 100" draw={tabStrip} paper={STRIP} fit="none" className={styles.paper} />
      {PAGES.map(([href, name]) => {
        const on = href === here;
        return (
          <a key={href} href={href} className={`${styles.tab} ${on ? styles.here : ''}`} aria-current={on ? 'page' : undefined}>
            {on && <motion.span layoutId="tabbar-mark" className={styles.mark} transition={{ type: 'spring', stiffness: 420, damping: 30 }}><PaperArt box="0 -2 40 34" draw={tabMark} paper={PAPER} className={styles.fill} /></motion.span>}
            <PaperArt box="0 0 120 90" draw={ICONS[name]} paper={PAPER} className={styles.icon} />
            <span className={styles.name} lang="en">{name}</span>
          </a>
        );
      })}
    </motion.nav>
  );
}
