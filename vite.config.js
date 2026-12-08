// Holy Merry! as a Vite + React app (docs/REACT-SHELL.md). The pages' 3D scenes and games stay the plain ES modules in
// js/ (each exports mount()), bundled by Vite; the files they load by path at runtime (models, pictures, sounds, the
// two games' own documents, the admin page) are copied into the build as they are.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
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
export default defineConfig({
  plugins: [react(), copyStatic(), markLoader()],
  // The pages' own stylesheets are linked as they open (src/components/LegacyPage), with this build's mark for freshness.
  define: { __BUILD__: JSON.stringify(build) },
  resolve: { alias: { three: fileURLToPath(new URL('./vendor/three/build/three.module.js', import.meta.url)) } },
  // (Vite's own files go in _app/, clear of the site's assets/ folder of models and fonts)
  build: { outDir: 'dist', assetsDir: '_app', emptyOutDir: true, rollupOptions: { external: [/^https:\/\//] } },
  server: { host: '127.0.0.1', port: 5173 },
});
