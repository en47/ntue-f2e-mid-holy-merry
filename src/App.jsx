// The frame every page shares (docs/REACT-SHELL.md): the header and its menu of paper tags, the page itself, the
// footer, the music, the footer's notes. Links inside the old pages' markup to the site's own addresses are followed by
// the router, so the music goes on and nothing reloads; a link to a part of the page scrolls to it smoothly.
import { useEffect, useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import SiteHeader from './components/SiteHeader/SiteHeader.jsx';
import SiteFooter from './components/SiteFooter/SiteFooter.jsx';
import MusicWidget from './components/MusicWidget.jsx';
import InfoDialog from './components/InfoDialog.jsx';
import TabBar from './components/TabBar/TabBar.jsx';
import { closeMenu } from './store/uiSlice.js';
import { mountBackToTop } from '../js/components/back-to-top.js';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Which paper loader each page has (js/site-loader.js); any other page waits for nothing of its own.
const LOADERS = { '/': 'home', '/intro': 'intro', '/game': 'game', '/wish': 'wish', '/vending': 'vending', '/santa': 'santa' };
export default function App() {
  const navigate = useNavigate(), { pathname } = useLocation(), dispatch = useDispatch(), opened = useRef(false), covered = useRef(null);
  useEffect(() => {
    const follow = event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest?.('a[href]');
      if (!link || link.target && link.target !== '_self' || link.hasAttribute('download')) return;
      const href = link.getAttribute('href');
      if (href.startsWith('#') && !link.classList.contains('skip-link')) {
        let target; try { target = document.getElementById(decodeURIComponent(href.slice(1))); } catch { return; }
        if (!target) return;
        event.preventDefault(); if (location.hash !== href) history.pushState(history.state, '', href);
        target.scrollIntoView({ block: 'start', behavior: still() ? 'instant' : 'smooth' });
        return;
      }
      if (!href.startsWith('/') || href.startsWith('//') || /^\/(games|vendor|images|assets)\b/.test(href)) return;
      event.preventDefault();
      // (the loader comes at once, while the new page's own code is still on its way, not only once it is drawn)
      const path = href.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
      if (path !== (location.pathname.replace(/\/+$/, '') || '/')) { window.holyLoader?.cover(LOADERS[path] ?? 'page'); covered.current = path; }
      navigate(href);
    };
    document.addEventListener('click', follow);
    return () => document.removeEventListener('click', follow);
  }, [navigate]);
  // A new page: before it is painted, its paper loader covers it (js/site-loader.js) until it is styled, its scenes are
  // ready and the pictures on its first screen are drawn, so a page is never seen half-built; it starts at its top (or at
  // the part its address names), with the menu folded. (The site's first page has the loader already.)
  useLayoutEffect(() => {
    dispatch(closeMenu());
    if (!opened.current) { opened.current = true; return; }
    const path = pathname.replace(/\/+$/, '') || '/';
    if (covered.current !== path) window.holyLoader?.cover(LOADERS[path] ?? 'page');
    covered.current = null;
    if (!location.hash) scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, dispatch]);
  useEffect(() => { const button = mountBackToTop(); return () => button.destroy(); }, []);
  return (
    <>
      <a className="skip-link" href="#main">跳至主要內容</a>
      <SiteHeader />
      <Outlet />
      <SiteFooter />
      <MusicWidget />
      <TabBar />
      <InfoDialog />
    </>
  );
}
