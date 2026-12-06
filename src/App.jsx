// The frame every page shares (docs/REACT-SHELL.md): the header and its menu of paper tags, the page itself, the
// footer, the music, the footer's notes. Links inside the old pages' markup to the site's own addresses are followed by
// the router, so the music goes on and nothing reloads; a link to a part of the page scrolls to it smoothly.
import { useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import SiteHeader from './components/SiteHeader/SiteHeader.jsx';
import SiteFooter from './components/SiteFooter/SiteFooter.jsx';
import MusicWidget from './components/MusicWidget.jsx';
import InfoDialog from './components/InfoDialog.jsx';
import { closeMenu } from './store/uiSlice.js';
import { mountBackToTop } from '../js/components/back-to-top.js';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export default function App() {
  const navigate = useNavigate(), { pathname } = useLocation(), dispatch = useDispatch();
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
      if (!href.startsWith('/') || href.startsWith('//') || /^\/(admin|games|vendor|images|assets)\b/.test(href)) return;
      event.preventDefault(); navigate(href);
    };
    document.addEventListener('click', follow);
    return () => document.removeEventListener('click', follow);
  }, [navigate]);
  // A new page starts at its top (or at the part its address names) with the menu folded.
  useEffect(() => { dispatch(closeMenu()); if (!location.hash) scrollTo({ top: 0, behavior: 'instant' }); }, [pathname, dispatch]);
  useEffect(() => { const button = mountBackToTop(); return () => button.destroy(); }, []);
  return (
    <>
      <a className="skip-link" href="#main">跳至主要內容</a>
      <SiteHeader />
      <Outlet />
      <SiteFooter />
      <MusicWidget />
      <InfoDialog />
    </>
  );
}
