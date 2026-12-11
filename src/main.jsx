// The site's entry (docs/REACT-SHELL.md): the Redux store, react-query for what comes from Firebase, and the router.
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { store } from './store/index.js';
import { router } from './router.jsx';
import { registerApp } from './pwa.js';
import '../css/shared.css';
import '../css/loader.css';

document.documentElement.classList.add('js-ready');
// A tab opened before a new deploy asks for page files that are gone: load the site afresh once (not in a loop).
addEventListener('vite:preloadError', event => {
  try { if (sessionStorage.getItem('holy-merry:reloaded') === __BUILD__) return; sessionStorage.setItem('holy-merry:reloaded', __BUILD__); } catch (error) { return; }
  event.preventDefault(); location.reload();
});
registerApp();
// ?timing: the load timing panel (js/components/timing-panel.js), fetched only when someone asks for it.
let timing = false;
try { timing = /[?&]timing(=|&|$)/.test(location.search) || sessionStorage.getItem('holy-merry:timing') === '1'; } catch (error) { /* no panel */ }
if (timing) import('../js/components/timing-panel.js').then(panel => { if (panel.timingWanted()) panel.mountTimingPanel(); });
const queries = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } } });
createRoot(document.querySelector('#root')).render(
  <Provider store={store}>
    <QueryClientProvider client={queries}>
      {/* (Framer Motion's movement follows the visitor's 減少動態 setting, as all the site's animation does) */}
      <MotionConfig reducedMotion="user"><RouterProvider router={router} /></MotionConfig>
    </QueryClientProvider>
  </Provider>,
);
