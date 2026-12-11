// 檢查冬青有沒有超出它所在那張紙雕圖的邊界（超出的部分會被切掉）：每一頁在電腦與手機尺寸打開，量每一張畫出來的圖裡
// 每一個冬青（paper-art.js 的 holly，帶 data-holly）的範圍，和那張圖的 viewBox 比；Santa 頁另外把每一片紙板（預先畫好的
// 圖片）與紙卡緞帶直接叫出來量。2026-12-11 使用者發現 Feeding Table 緞帶上的冬青被切掉。
// 先啟動 npm run dev；node scripts/check-art-clipping.mjs [網址，預設 http://127.0.0.1:5173]
import { chromium, devices } from 'playwright';

const BASE = (process.argv[2] ?? 'http://127.0.0.1:5173').replace(/\/$/, '');
const ROUTES = ['/', '/intro', '/game', '/wish', '/vending', '/santa', '/mailbox'];
const measure = () => {
  // How far each holly in `svg` runs past the edges of `viewBox` (in the drawing's own units; > 0.5 counts).
  window.__clipped = [];
  window.__measure = (svg, viewBox, where) => {
    const [vx, vy, vw, vh] = String(viewBox).split(/[\s,]+/).map(Number), hollies = svg.querySelectorAll('[data-holly]');
    if (!hollies.length) return;
    const host = document.createElement('div'); host.style.cssText = 'position:absolute;left:-99999px;top:0;';
    const width = svg.getAttribute('width'), height = svg.getAttribute('height');
    svg.setAttribute('width', vw); svg.setAttribute('height', vh); host.append(svg); document.body.append(host);
    const toSvg = svg.getScreenCTM().inverse();
    for (const holly of hollies) {
      const box = holly.getBBox(), m = toSvg.multiply(holly.getScreenCTM()), points = [[box.x, box.y], [box.x + box.width, box.y], [box.x, box.y + box.height], [box.x + box.width, box.y + box.height]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(m));
      const left = vx - Math.min(...points.map(p => p.x)), top = vy - Math.min(...points.map(p => p.y)), right = Math.max(...points.map(p => p.x)) - (vx + vw), bottom = Math.max(...points.map(p => p.y)) - (vy + vh);
      const over = Object.entries({ 上: top, 下: bottom, 左: left, 右: right }).filter(([, v]) => v > .5).map(([k, v]) => `${k} ${v.toFixed(1)}`);
      if (over.length) window.__clipped.push(`${where}｜viewBox ${viewBox}｜冬青超出 ${over.join('、')}`);
    }
    host.remove(); if (width) svg.setAttribute('width', width); else svg.removeAttribute('width'); if (height) svg.setAttribute('height', height); else svg.removeAttribute('height');
  };
  window.__paperCheck = (svg, viewBox, className) => window.__measure(svg, viewBox, `${location.pathname} ${className || '(無 class)'}`);
};

const browser = await chromium.launch();
const found = new Set();
for (const [name, options] of [['電腦', { viewport: { width: 1440, height: 900 } }], ['手機', devices['iPhone 13']]]) {
  const context = await browser.newContext(options);
  await context.addInitScript(measure);
  for (const route of ROUTES) {
    const page = await context.newPage();
    await page.goto(BASE + route); await page.waitForTimeout(6000);
    if (route === '/santa' && name === '電腦') {
      // every board of the village and the cabin (pictures made ahead of time), and the cards' ribbon, drawn here to be measured
      await page.evaluate(async () => {
        const { everyCut, boardSvg } = await import('/js/components/cabin-paint.js');
        for (const [file, board, state] of everyCut()) { const svg = boardSvg(board, 1, state); window.__measure(svg, svg.getAttribute('viewBox'), `Santa 紙板 ${file}`); }
        const { banner } = await import('/js/components/cabin-banner.js');
        const host = document.createElement('div'); document.body.append(host);
        const keep = window.__paperCheck; window.__paperCheck = (svg, viewBox) => window.__measure(svg, viewBox, 'Santa 紙卡緞帶（banner）'); banner(host, ['Feeding Table', '餵食表']); window.__paperCheck = keep; host.remove();
      });
    }
    for (const line of await page.evaluate(() => window.__clipped)) found.add(line);
    await page.close();
  }
  await context.close();
}
await browser.close();
console.log(found.size ? [...found].join('\n') : '沒有冬青超出邊界');
process.exit(found.size ? 1 : 0);
