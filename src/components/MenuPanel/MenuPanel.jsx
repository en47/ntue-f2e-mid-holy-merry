// The phone's menu (docs/MAILBOX.md): a sheet of paper slides down from the header with the six pages as paper tiles,
// each with its little picture; the page you are on is pink with a red bookmark. A desktop keeps its string of tags.
import { AnimatePresence, motion } from 'framer-motion';
import { useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import PaperArt from '../PaperArt.jsx';
import { ICONS, PAPER, SOFT, panelSheet, tile } from '../../../js/components/north-pole-art.js';
import { PAGES } from '../SiteHeader/pages.js';
import styles from './MenuPanel.module.css';

const PLAIN = tile('#fffaf0', '#e3d2b0'), HERE = tile('#fbe9e4', '#c0443b');
export default function MenuPanel() {
  const open = useSelector(state => state.ui.menuOpen), here = useLocation().pathname.replace(/\/+$/, '') || '/';
  return (
    <AnimatePresence>
      {open && (
        <motion.nav className={styles.panel} aria-label="選單" initial={{ opacity: 0, scaleY: .6 }} animate={{ opacity: 1, scaleY: 1 }} exit={{ opacity: 0, y: -14 }} transition={{ type: 'spring', stiffness: 320, damping: 26 }}>
          <PaperArt box="0 0 400 500" draw={panelSheet} paper={SOFT} fit="none" className={styles.paper} />
          <motion.div className={styles.grid} initial="hidden" animate="shown" variants={{ shown: { transition: { staggerChildren: .05, delayChildren: .12 } } }}>
            {PAGES.map(([href, name]) => (
              <motion.a key={href} href={href} className={`${styles.tile} ${href === here ? styles.here : ''}`} aria-current={href === here ? 'page' : undefined}
                variants={{ hidden: { opacity: 0, y: -10, scale: .9 }, shown: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 420, damping: 20 } } }}>
                <PaperArt box="0 0 160 140" draw={href === here ? HERE : PLAIN} paper={SOFT} fit="none" className={styles.tilePaper} />
                <PaperArt box="0 0 120 90" draw={ICONS[name]} paper={PAPER} className={styles.icon} />
                <span className={styles.name} lang="en">{name}</span>
              </motion.a>
            ))}
          </motion.div>
        </motion.nav>
      )}
    </AnimatePresence>
  );
}
