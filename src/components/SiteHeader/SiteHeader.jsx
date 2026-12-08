// The header: the brand; the menu (a desktop's paper tags on a string of lights, js/components/nav-lights.js, which
// draws the tags into these links, swings them and runs a light from the last page's tag to this one; a phone's 選單 tag
// opens a sheet of paper tiles instead, MenuPanel); and the visitor's avatar with their account card (Account). The tags'
// contents belong to nav-lights, so React renders them once and only marks the current page on them here.
import { memo, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { mountNavLights } from '../../../js/components/nav-lights.js';
import { closeMenu, toggleMenu } from '../../store/uiSlice.js';
import { closeCard } from '../../store/accountSlice.js';
import Account from '../Account/Account.jsx';
import MenuPanel from '../MenuPanel/MenuPanel.jsx';
import { PAGES } from './pages.js';
import styles from './SiteHeader.module.css';

const Markup = memo(function Markup() {
  return (
    <header className={`site-header ${styles.header}`}><div className={`shell header-inner ${styles.inner}`}>
      <a className="brand" href="/" aria-label="Holy Merry! 首頁"><span className="brand-mark" aria-hidden="true">h</span><span><span className="brand-name">Holy Merry!</span><span className="brand-small">Holy Moly! It's Christmas!</span></span></a>
      <button className={`menu-toggle ${styles.toggle}`} id="menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav">選單 ☰</button>
      <div className={styles.menu}>
        <nav className="site-nav" id="site-nav" aria-label="主要導覽">{PAGES.map(([href, name]) => <a key={href} href={href}>{name}</a>)}</nav>
      </div>
      <Account />
    </div><MenuVeil /><MenuPanel /></header>
  );
});
// The veil behind the open menu on a phone: the page fades back, and a tap anywhere on it folds the menu.
function MenuVeil() {
  const open = useSelector(state => state.ui.menuOpen), dispatch = useDispatch();
  return <AnimatePresence>{open && <motion.div key="veil" className={styles.veil} aria-hidden="true" onClick={() => dispatch(closeMenu())} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .25 }} />}</AnimatePresence>;
}
export default function SiteHeader() {
  const { pathname } = useLocation(), open = useSelector(state => state.ui.menuOpen), dispatch = useDispatch(), lights = useRef(null);
  useEffect(() => {
    const toggle = document.querySelector('#menu-toggle'), click = () => { dispatch(closeCard()); dispatch(toggleMenu()); };
    toggle.addEventListener('click', click); return () => toggle.removeEventListener('click', click);
  }, [dispatch]);
  useEffect(() => {
    const nav = document.querySelector('#site-nav'), here = pathname.replace(/\/+$/, '') || '/';
    for (const link of nav.querySelectorAll('a')) { if (link.getAttribute('href') === here) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current'); }
    lights.current?.destroy(); lights.current = mountNavLights(nav);
    return () => { lights.current?.destroy(); lights.current = null; };
  }, [pathname]);
  useEffect(() => { document.querySelector('#menu-toggle').setAttribute('aria-expanded', String(open)); }, [open]);
  return <Markup />;
}
