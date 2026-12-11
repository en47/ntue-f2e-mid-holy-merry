// 產生分享預覽圖 images/share.jpg（1200 × 630，LINE、Facebook 分享連結時顯示；index.html 的 og:image 指向它）。
// 畫法在 js/components/share-art.js，用網站同一套紙雕濾鏡在瀏覽器裡畫好再截圖。
// 先啟動 npm run dev；node scripts/build-share-image.mjs [網址，預設 http://127.0.0.1:5173]
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const BASE = (process.argv[2] ?? 'http://127.0.0.1:5173').replace(/\/$/, '');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.goto(`${BASE}/intro`);
// (a page of its own on the site's address, so the drawings' modules load as the site's do)
await page.setContent(`<!doctype html><meta charset="utf-8">
<style>html, body { margin: 0; } #card { position: relative; width: 1200px; height: 630px; overflow: hidden; } #card .art-layer { position: absolute; inset: 0; } #card img { display: block; width: 100%; height: 100%; }</style>
<div id="card"></div>
<script type="module">
  import { paperLayer } from '/js/components/paper-art.js';
  import { SHARE_BOX, SHARE_LAYERS } from '/js/components/share-art.js';
  const card = document.querySelector('#card');
  for (const { name, paper, draw } of SHARE_LAYERS) paperLayer(card, SHARE_BOX, name, draw, { paper, eager: true });
  window.drawn = Promise.all([...card.querySelectorAll('img')].map(image => image.decode())).then(() => true);
</script>`);
await page.waitForFunction(() => window.drawn, null, { timeout: 30000 });
await page.evaluate(() => window.drawn);
await page.locator('#card').screenshot({ path: fileURLToPath(new URL('../images/share.jpg', import.meta.url)), type: 'jpeg', quality: 88 });
await browser.close();
console.log('images/share.jpg 1200 × 630');
