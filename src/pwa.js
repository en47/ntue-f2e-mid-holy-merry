// The service worker (vite.config.js, docs/PWA.md), registered once the page has loaded, and only in a build (the dev
// server has none). A new one takes over by itself; the page in use is never reloaded under the visitor, it simply
// opens from the new copy next time.
export function registerApp() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  addEventListener('load', async () => {
    try { const { Workbox } = await import('workbox-window'); await new Workbox('/sw.js', { scope: '/' }).register(); } catch (error) { console.warn('The app could not be kept for offline use', error); }
  }, { once: true });
}
