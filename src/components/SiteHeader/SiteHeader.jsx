// The header: the brand, and the menu of paper tags on a string of lights (js/components/nav-lights.js draws the tags
// into these links and swings them; it is mounted again on every page, so the light runs from the last page's tag to
// this one). The tags' contents belong to nav-lights, so React renders them once and only the current page and the
// menu's state are set on them here. On a phone the menu folds into the 選單 tag (Redux: ui.menuOpen).
import { memo, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { mountNavLights } from '../../../js/components/nav-lights.js';
import { toggleMenu } from '../../store/uiSlice.js';
import styles from './SiteHeader.module.css';

export const PAGES = [['/', 'Home'], ['/intro', 'Intro'], ['/game', 'Game'], ['/wish', 'Wish'], ['/vending', 'Vending'], ['/santa', 'Santa']];
const Markup = memo(function Markup() {
  return (
    <header className={`site-header ${styles.header}`}><div className="shell header-inner">
      <a className="brand" href="/" aria-label="Holy Merry! 首頁"><span className="brand-mark" aria-hidden="true">h</span><span><span className="brand-name">Holy Merry!</span><span className="brand-small">Holy Moly! It's Christmas!</span></span></a>
      <button className="menu-toggle" id="menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav">選單 ☰</button>
      <nav className="site-nav" id="site-nav" aria-label="主要導覽">{PAGES.map(([href, name]) => <a key={href} href={href}>{name}</a>)}</nav>
    </div></header>
  );
});
export default function SiteHeader() {
  const { pathname } = useLocation(), open = useSelector(state => state.ui.menuOpen), dispatch = useDispatch(), lights = useRef(null);
  useEffect(() => {
    const toggle = document.querySelector('#menu-toggle'), click = () => dispatch(toggleMenu());
    toggle.addEventListener('click', click); return () => toggle.removeEventListener('click', click);
  }, [dispatch]);
  useEffect(() => {
    const nav = document.querySelector('#site-nav'), here = pathname.replace(/\/+$/, '') || '/';
    for (const link of nav.querySelectorAll('a')) { if (link.getAttribute('href') === here) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current'); }
    lights.current?.destroy(); lights.current = mountNavLights(nav);
    return () => { lights.current?.destroy(); lights.current = null; };
  }, [pathname]);
  useEffect(() => {
    document.querySelector('#site-nav').classList.toggle('is-open', open);
    document.querySelector('#menu-toggle').setAttribute('aria-expanded', String(open));
  }, [open]);
  return <Markup />;
}
