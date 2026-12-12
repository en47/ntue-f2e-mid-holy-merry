// 部署前檢查：每個網址在老師要的三種尺寸（電腦 1440×900、11 吋 iPad 直拿、6.7～6.9 吋 iPhone）都打得開、沒有錯誤、React 沒有整頁壞掉（2026-12-11 信箱頁曾因未定義變數整頁壞掉卻照樣部署）。
// 先啟動 npm run dev（或 npm run build && npm run preview 再傳網址）；node scripts/check-routes.mjs [網址]
import { chromium, devices } from 'playwright';
const base = process.argv[2] ?? 'http://127.0.0.1:5190';
const browser = await chromium.launch();
let failed = 0;
for (const [name, ctx] of [['電腦', { viewport: { width: 1440, height: 900 } }], ['iPad 11 吋', devices['iPad Pro 11']], ['iPhone 6.7～6.9 吋', { viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }]]) {
  const context = await browser.newContext(ctx), out = [];
  for (const route of ['/', '/intro', '/game', '/wish', '/vending', '/santa', '/mailbox', '/admin', '/no-such-page']) {
    const page = await context.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.goto(base + route); await page.waitForTimeout(4000);
    const crashed = await page.evaluate(() => /Unexpected Application Error/.test(document.body.innerText));
    if (crashed || errors.length) failed++;
    out.push(`${route} ${crashed || errors.length ? '✗ ' + (errors[0] ?? 'crash') : '✓'}`); await page.close();
  }
  console.log(name, out.join('  ')); await context.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
