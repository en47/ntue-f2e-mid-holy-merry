// 載入速度驗收：每頁在模擬手機（CPU 慢 4 倍、4G 網路、真的顯示卡）下，從開啟到載入畫面淡出要在 LIMIT 毫秒內。
// 先啟動 npm run build && npm run preview；node scripts/check-load-speed.mjs [頁名…]（index 是首頁）；PROFILE=vending 會印出該頁最花時間的函式。
import { chromium } from 'playwright';

const BASE = (process.env.BASE ?? 'http://127.0.0.1:4173').replace(/\/$/, '') + '/';
const LIMIT = Number(process.env.LIMIT ?? 10000), CPU = Number(process.env.CPU ?? 4), PROFILE = process.env.PROFILE;
const pages = process.argv.slice(2).length ? process.argv.slice(2) : ['index', 'intro', 'game', 'wish', 'vending', 'santa'];
// 4G：下載約 9 Mbps、上傳 3 Mbps、延遲 85 ms（Lighthouse 的 Slow 4G 偏慢，這裡取一般 4G）。
const NET = { offline: false, latency: 85, downloadThroughput: 9e6 / 8, uploadThroughput: 3e6 / 8 };

const browser = await chromium.launch({ headless: false, args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
let failed = 0;
for (const name of pages) {
  // (no service worker: once it takes over it fetches for the page outside the slowed network, and files came in far too
  // fast, 2026-12-11; a first visit has none yet anyway)
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.addInitScript(() => { try { sessionStorage.setItem('holy-merry:cabin:turn', '1'); } catch { /* 無 */ } window.__long = []; new PerformanceObserver(list => list.getEntries().forEach(entry => window.__long.push(entry.duration))).observe({ type: 'longtask', buffered: true }); });
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', NET); await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  let bytes = 0; cdp.on('Network.loadingFinished', event => { bytes += event.encodedDataLength; });
  if (PROFILE === name) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 2000 }); await cdp.send('Profiler.start'); }
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  const start = Date.now();
  await page.goto(`${BASE}${name === 'index' ? '' : name}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => !document.documentElement.classList.contains('is-loading'), null, { timeout: 120000, polling: 100 }).catch(() => {});
  const ready = Date.now() - start;
  if (PROFILE === name) {
    const { profile } = await cdp.send('Profiler.stop');
    const parent = new Map(), byId = new Map(profile.nodes.map(node => [node.id, node])), total = new Map();
    for (const node of profile.nodes) for (const child of node.children ?? []) parent.set(child, node.id);
    profile.samples.forEach((id, i) => { const seen = new Set(); for (let at = id; at; at = parent.get(at)) { const { functionName, url, lineNumber } = byId.get(at).callFrame; if (!url.includes('/js/')) continue; const key = `${functionName || '(anon)'} ${url.replace(BASE, '').split('?')[0]}:${lineNumber + 1}`; if (!seen.has(key)) { seen.add(key); total.set(key, (total.get(key) ?? 0) + (profile.timeDeltas[i] ?? 0)); } } });
    [...total].sort((a, b) => b[1] - a[1]).slice(0, 20).forEach(([key, time]) => console.log(`   ${Math.round(time / 1000)}ms ${key}`));
  }
  const long = await page.evaluate(() => ({ total: Math.round(window.__long.reduce((a, b) => a + b, 0)), max: Math.round(Math.max(0, ...window.__long)) }));
  const ok = ready <= LIMIT && !errors.length; if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name.padEnd(8)} ${String(ready).padStart(6)} ms  ${(bytes / 1e6).toFixed(1)} MB  主執行緒卡住 ${long.total} ms（最長 ${long.max} ms）${errors.length ? `  錯誤：${errors[0]}` : ''}`);
  await context.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
