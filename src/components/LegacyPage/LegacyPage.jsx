// One of the six pages as it was built before React (docs/REACT-SHELL.md): its markup (src/pages/markup), its own
// stylesheets, and its scenes and games (the modules in js/, each exporting mount()). Opening the page links its
// stylesheets, puts its markup in, and mounts its modules once both are ready; leaving it unmounts them (each releases
// what it held: timers, observers, Three.js) and takes its stylesheets away again, so no page's styles reach another.
import { useEffect, useRef } from 'react';
import PAGES from '../../pages/pages.json';
import { mountForeground } from '../../../js/components/page-foreground.js';
import { mountSantaPlaceholders } from '../../../js/components/santa-placeholder.js';
import styles from './LegacyPage.module.css';

// A page's stylesheet, and when it is in. One that fails (a phone's network dropping a moment, an app's browser) is asked
// for twice more; still failing, the page is reloaded once (never again in this tab), rather than shown unstyled.
const RELOADED = 'holy-merry:css-reload';
function stylesheet(href) {
  const link = document.createElement('link');
  // (while developing, a fresh copy each time the page opens: the build's stamp stays the same while the files change, and
  // the browser would go on using the sheet it had, under modules that are already new)
  const fresh = import.meta.env.DEV ? `&t=${Date.now()}` : '';
  link.rel = 'stylesheet'; link.href = `/${href}?v=${__BUILD__}${fresh}`; link.dataset.page = '';
  const ready = new Promise(done => {
    let tries = 0;
    link.onload = done;
    link.onerror = () => {
      if (++tries <= 2) { setTimeout(() => { link.href = `/${href}?v=${__BUILD__}&retry=${tries}`; }, 500 * tries); return; }
      let again = false; try { again = !sessionStorage.getItem(RELOADED); if (again) sessionStorage.setItem(RELOADED, '1'); } catch { /* no storage: show it as it is */ }
      if (again) location.reload(); else done();
    };
  });
  document.head.append(link);
  return { link, ready };
}
export default function LegacyPage({ name, markup, load }) {
  const host = useRef(null), page = PAGES[name];
  useEffect(() => {
    let left = false, unmounts = [];
    const body = document.body, before = body.className;
    body.className = page.bodyClass; body.dataset.loader = page.loader; body.dataset.pageReady = ''; document.title = page.title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', page.description);
    const sheets = page.css.map(stylesheet);
    // (the Wish page starts downloading the Firebase SDK at once, alongside its own modules)
    const preloads = (page.preload ?? []).map(href => { const link = document.createElement('link'); link.rel = 'modulepreload'; link.href = href; link.crossOrigin = ''; document.head.append(link); return link; });
    Promise.all([load(), ...sheets.map(sheet => sheet.ready)]).then(([modules]) => {
      if (left) return;
      mountForeground(host.current.querySelector('.page-foreground')); mountSantaPlaceholders();
      unmounts = [modules].flat().map(module => module.mount());
      // (in place, styled and mounted: the loader over it may go once its own scenes are ready, js/site-loader.js)
      body.dataset.pageReady = page.loader;
    });
    // (a page that fails to let go is reported, but never takes the frame and the next page down with it)
    return () => { left = true; for (const unmount of unmounts) { try { unmount?.(); } catch (error) { console.error(`Leaving ${name}`, error); } } sheets.forEach(({ link }) => link.remove()); preloads.forEach(link => link.remove()); body.className = before; };
  }, [name, page, load]);
  return <div className={styles.page} ref={host} dangerouslySetInnerHTML={{ __html: markup }} />;
}
