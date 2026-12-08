// Holy Merry! as a Vite + React app (docs/REACT-SHELL.md). The pages' 3D scenes and games stay the plain ES modules in
// js/ (each exports mount()), bundled by Vite; the files they load by path at runtime (models, pictures, sounds, the
// two games' own documents, the admin page) are copied into the build as they are.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { cp, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
// What the pages fetch by path, copied whole; minus the original models kept only for the tests (as the hosting
// ignore list has it) and anything hidden.
// (the admin page is the React route /admin now; the old admin.html stays in the repository for the midterm site)
const STATIC = ['assets', 'images', 'vendor', 'games', 'js', 'css'];
const SKIP = [/\/\./, /assets\/models\/source(\/|$)/, /assets\/models\/(wish-tree|wish-elf|wish-elf-original|reindeer|santa-dance|santa-claus|santa-seated)\.glb$/, /assets\/santa claus\.glb$/, /assets\/[^/]*music[^/]*\.mp3$/];
function copyStatic() {
  return {
    name: 'copy-static', apply: 'build',
    async closeBundle() {
      for (const item of STATIC) await cp(`${root}${item}`, `${root}dist/${item}`, { recursive: true, filter: from => !SKIP.some(pattern => pattern.test(from.replaceAll('\\', '/'))) });
    },
  };
}
const build = Date.now().toString(36);
// The loader is a classic script outside the bundle (it must run before anything paints), so its address carries this
// build's mark too: a phone holding last deploy's copy for an hour had no route-change loader at all (docs/LOAD-SPEED.md).
function markLoader() {
  return { name: 'mark-loader', transformIndexHtml: html => html.replace('src="/js/site-loader.js"', `src="/js/site-loader.js?v=${build}"`) };
}
// An app one can put on the home screen and open again without a connection (docs/PWA.md). Kept ahead: the frame (the
// page, Vite's files, the icons). Kept as they are used: the pages' own files (models, pictures, scripts, styles, the
// games), shown from the copy at once and refreshed behind it; Vite's models and fonts once fetched; the Firebase SDK by its fixed version. Never kept: the
// music (a phone asks for it a piece at a time) and sign-in and the letters (Firestore). The app's page stands in for any
// address of the site, but not for a file's (the old .html addresses, which the server sends on; the games' documents).
// (each matcher is written into sw.js as its own text, so it may use nothing from around it)
function pwa() {
  return VitePWA({
    injectRegister: false, registerType: 'autoUpdate', filename: 'sw.js', manifestFilename: 'manifest.webmanifest',
    includeAssets: [],
    manifest: {
      id: '/', name: 'Holy Merry! 紙雕聖誕節', short_name: 'Holy Merry!', lang: 'zh-Hant', dir: 'ltr',
      description: '讀聖誕故事、玩小遊戲、寫信給聖誕老人、逛聖誕市集，再到聖誕老人的小屋坐坐。',
      start_url: '/', scope: '/', display: 'standalone', background_color: '#f7efe2', theme_color: '#dfeef3',
      icons: [
        { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
      shortcuts: [
        { name: '寫信給聖誕老人', short_name: 'Wish', url: '/wish', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
        { name: '聖誕市集', short_name: 'Market', url: '/vending', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
        { name: '我的信箱', short_name: 'Mailbox', url: '/mailbox', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      ],
    },
    workbox: {
      globPatterns: ['index.html', '_app/**/*.{js,css}', 'icons/*.png'],
      navigateFallback: '/index.html',
      navigateFallbackDenylist: [/\.[a-z0-9]+$/i, /^\/(vendor|games|assets|images|css|js|_app|icons)\//],
      cleanupOutdatedCaches: true, clientsClaim: true, skipWaiting: true,
      maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      runtimeCaching: [
        { urlPattern: ({ url, sameOrigin }) => sameOrigin && /\.(mp3|m4a|ogg|wav)$/i.test(url.pathname), handler: 'NetworkOnly' },
        // (Vite's other files: models, fonts, the elves' motions; their names change with them, so a kept copy is always right)
        { urlPattern: ({ url, sameOrigin }) => sameOrigin && /^\/_app\/.+\.(glb|json|woff2?|png|webp|jpe?g)$/i.test(url.pathname), handler: 'CacheFirst', options: { cacheName: 'app-files', expiration: { maxEntries: 40 }, cacheableResponse: { statuses: [200] } } },
        { urlPattern: ({ url, sameOrigin }) => sameOrigin && /^\/(js|css)\//.test(url.pathname), handler: 'StaleWhileRevalidate', options: { cacheName: 'site-code', expiration: { maxEntries: 120, maxAgeSeconds: 30 * 86400 } } },
        { urlPattern: ({ url, sameOrigin }) => sameOrigin && /^\/(assets|images|vendor|games)\//.test(url.pathname), handler: 'StaleWhileRevalidate', options: { cacheName: 'site-files', expiration: { maxEntries: 400, maxAgeSeconds: 30 * 86400 }, cacheableResponse: { statuses: [200] } } },
        { urlPattern: ({ url }) => url.origin === 'https://www.gstatic.com' && url.pathname.startsWith('/firebasejs/'), handler: 'CacheFirst', options: { cacheName: 'firebase-sdk', expiration: { maxEntries: 20 }, cacheableResponse: { statuses: [0, 200] } } },
      ],
    },
  });
}
// On the dev server /admin is the React page too, not the old admin/ folder kept for the midterm site.
function adminRoute() {
  return { name: 'admin-route', apply: 'serve', configureServer(server) { server.middlewares.use((request, response, next) => { if (/^\/admin\/?(\?|$)/.test(request.url)) request.url = '/index.html'; next(); }); } };
}
export default defineConfig({
  plugins: [react(), copyStatic(), markLoader(), pwa(), adminRoute()],
  // The pages' own stylesheets are linked as they open (src/components/LegacyPage), with this build's mark for freshness.
  define: { __BUILD__: JSON.stringify(build) },
  resolve: { alias: { three: fileURLToPath(new URL('./vendor/three/build/three.module.js', import.meta.url)) } },
  // (Vite's own files go in _app/, clear of the site's assets/ folder of models and fonts)
  build: { outDir: 'dist', assetsDir: '_app', emptyOutDir: true, rollupOptions: { external: [/^https:\/\//] } },
  server: { host: '127.0.0.1', port: 5173 },
});
