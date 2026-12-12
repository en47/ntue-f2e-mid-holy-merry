// 信箱頁版面檢查（2026-12-11 使用者：「版面配置也要反覆檢查」）：在老師要的三種尺寸（電腦 1440×900、11 吋 iPad 直拿、6.7～6.9 吋 iPhone），各用沒有信、3 封、
// 20 封打開 /mailbox，量吊牌、拱窗、信格櫃、佈告板、小精靈、櫃檯等區塊有沒有互相重疊、超出畫面，通行證的字有沒有
// 擠出來、佈告板上的東西有沒有跑出框、抽屜的日期在不在標籤卡裡、小精靈走到兩端會不會碰到不該碰的、一進來的對話框，信格至少看得到兩排，按服務鈴後小精靈的對話框沒有蓋到佈告板、信格櫃、吊牌。截圖存到 --shots 指定的資料夾（不給就不存）。
// 先開 Firebase 模擬器與 npm run dev；node scripts/check-mailbox-layout.mjs [網址，預設 http://127.0.0.1:5190] [--shots 資料夾]
import { chromium, devices } from 'playwright';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2), shotsAt = args.indexOf('--shots'), shots = shotsAt >= 0 ? args.splice(shotsAt, 2)[1] : null;
const BASE = (args[0] ?? 'http://127.0.0.1:5190').replace(/\/$/, '');
const touch = { isMobile: true, hasTouch: true };
// the three sizes the course asks for (the user, 2026-12-12): a computer, an 11-inch iPad held upright, a 6.7–6.9-inch iPhone
const SIZES = [
  ['電腦 1440×900', { viewport: { width: 1440, height: 900 } }],
  ['iPad 11 吋', devices['iPad Pro 11']],
  ['iPhone 6.7～6.9 吋', { viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, ...touch }],
];
const PAIRS = [['吊牌', '佈告板'], ['吊牌', '拱窗'], ['吊牌', '信格櫃'], ['信格櫃', '佈告板'], ['信格櫃', '拱窗'], ['信格櫃', '小精靈'], ['信格櫃', '櫃檯'], ['佈告板', '櫃檯'], ['拱窗', '小精靈'], ['拱窗', '佈告板'], ['小精靈', '服務鈴'], ['信格櫃', '印台'], ['佈告板', '印台'], ['佈告板', '信件包'], ['佈告板', '服務鈴'], ['小精靈', '佈告板'], ['服務鈴', '信件包'], ['郵筒', '拱窗'], ['郵筒', '佈告板'], ['郵筒', '信格櫃'], ['郵筒', '服務鈴'], ['郵筒牌', '拱窗'], ['郵筒牌', '佈告板'], ['郵筒牌', '信格櫃']];
// where the walking elf may not go (at either end of his walk): past the window on a computer; on a stacked layout, into the
// cabinet or the cork board above him (on a computer he passes in front of those, as the user wants)
const WALKS = [['拱窗', false], ['信格櫃', true], ['佈告板', true], ['吊牌', true]];

async function seed(page, count) {
  if (!count) return;
  await page.evaluate(async count => {
    const { visitorRepository } = await import('/js/services/wish-repository.js'); const repo = await visitorRepository();
    for (let i = 0; i < count; i++) await repo.submitWish(repo.draft({ nickname: '測試', content: `第 ${i + 1} 封信`, visibility: i % 3 ? 'public' : 'private' }));
  }, count);
}
function measure() {
  const pick = name => document.querySelector(`main [class*="_${name}_"]`);
  const box = node => { if (!node) return null; const r = node.getBoundingClientRect(), style = getComputedStyle(node); return r.width && r.height && style.display !== 'none' && style.visibility !== 'hidden' ? { left: r.left + scrollX, top: r.top + scrollY, right: r.right + scrollX, bottom: r.bottom + scrollY } : null; };
  const counter = box(pick('counter'));
  const parts = {
    吊牌: box(pick('board')), 拱窗: box(pick('window')), 信格櫃: (() => { const a = box(pick('cabinet')), b = box(pick('plate')); return a && b ? { ...a, top: Math.min(a.top, b.top) } : a; })(),
    佈告板: box(pick('cork')), 小精靈: box(pick('elf')), 櫃檯: counter && { ...counter, bottom: counter.top + 2 }, 服務鈴: box(pick('bell')), 印台: box(pick('pad')), 信件包: box(pick('bundle')), 郵筒: box(pick('postbox')), 郵筒牌: box(pick('postTag')), 橫樑: box(pick('beam')), 護牆板: box(pick('panels')),
  };
  const list = pick('slots'), cell = list?.querySelector('li'), slots = list ? { columns: getComputedStyle(list).gridTemplateColumns.split(' ').length, cells: list.children.length, shown: list.clientHeight, cell: cell?.getBoundingClientRect().height ?? 0, cellWidth: cell?.getBoundingClientRect().width ?? 0 } : null;
  const pass = pick('pass'), squeezed = pass ? [...pass.querySelectorAll('p, button')].filter(n => n.scrollWidth > n.clientWidth + 1 || n.getBoundingClientRect().right > pass.getBoundingClientRect().right + 1).map(n => n.textContent.slice(0, 12)) : [];
  const lines = node => { const range = document.createRange(); range.selectNodeContents(node); return new Set([...range.getClientRects()].map(r => Math.round(r.top))).size; };
  const wraps = pass ? [...pass.querySelectorAll('[class*="_passKind_"], button')].filter(n => lines(n.querySelector('[class*="_label_"]') ?? n) > 1).map(n => n.textContent)  /* (a paper button: count its words' lines, not its paper's) */ : [];
  // everything pinned on the cork board stays inside its frame (and fits without scrolling)
  const cork = pick('cork'), pinned = pick('pinned'), frame = cork?.getBoundingClientRect();
  const spill = cork && pinned ? [...pinned.children].filter(n => { const r = n.getBoundingClientRect(); return r.height && (r.bottom > frame.bottom - 8 || r.right > frame.right - 4 || r.left < frame.left + 4); }).map(n => n.textContent.slice(0, 10)) : [];
  // (a few px is only the tilted pass and note sticking out of their own boxes)
  const hidden = pinned && getComputedStyle(pinned).overflowY !== 'visible' ? pinned.scrollHeight - pinned.clientHeight : 0;
  // the elf at both ends of his walk (as the page works it out: 2% of the room, at least 16px, from each side)
  const elf = pick('elf'), room = pick('room'), at = box(elf), reach = [];
  if (at && room && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const width = room.getBoundingClientRect().width, edge = Math.max(16, width * .02), home = elf.offsetLeft, shift = parseFloat(getComputedStyle(elf).transform.split(',')[4]) || 0;
    for (const to of [edge - home, width - edge - elf.offsetWidth - home]) reach.push({ ...at, left: at.left - shift + to, right: at.right - shift + to });
  }
  const stacked = room ? getComputedStyle(room).display === 'grid' : false;
  // two windows (an upright tablet): as far from either side, and the sign half way between
  const panes = [...document.querySelectorAll('main [class*="_window_"]')].map(n => box(n)).filter(Boolean), sign = parts.吊牌, wide = room?.getBoundingClientRect();
  const lopsided = panes.length === 2 && wide ? Math.abs((panes[0].left - wide.left) - (wide.right - panes[1].right)) : 0, offCentre = panes.length === 2 && sign && wide ? Math.abs((sign.left + sign.right) / 2 - (wide.left + wide.right) / 2) : 0;
  const days = [...document.querySelectorAll('main [class*="_drawerDay_"]')].filter(n => n.scrollWidth > n.clientWidth + 1).length;
  const said = (() => { const r = document.querySelector('main [class*="_bubble_"]')?.getBoundingClientRect(); return r && { left: r.left + scrollX, top: r.top + scrollY, right: r.right + scrollX, bottom: r.bottom + scrollY }; })();
  return { parts, slots, squeezed, wraps, spill, hidden, reach, stacked, days, said, lopsided, offCentre, width: document.documentElement.clientWidth, scrollWidth: document.documentElement.scrollWidth };
}

const browser = await chromium.launch();
if (shots) mkdirSync(shots, { recursive: true });
const problems = [], table = [];
for (const [name, options] of SIZES) {
  for (const count of [0, 3, 20]) {
    const context = await browser.newContext(options), page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`${BASE}/mailbox`); await page.waitForTimeout(3500);
    await seed(page, count).catch(e => errors.push(`寫信失敗 ${e.message}`));
    if (count) { await page.reload(); }
    await page.waitForTimeout(count ? 5000 : 3000);
    const m = await page.evaluate(measure), where = `${name}｜${count} 封`;
    const overlap = (p, q) => Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 2;
    for (const [i, end] of m.reach.entries()) for (const [part, stackedOnly] of WALKS) {
      const q = m.parts[part]; if (!q || (stackedOnly && !m.stacked)) continue;
      if (overlap(end, q)) problems.push(`${where}｜小精靈走到${i ? '右' : '左'}端時碰到${part}`);
    }
    if (m.lopsided > 4) problems.push(`${where}｜兩扇窗離左右的距離差 ${Math.round(m.lopsided)}px`);
    if (m.offCentre > 4) problems.push(`${where}｜吊牌沒有在兩扇窗正中間（差 ${Math.round(m.offCentre)}px）`);
    if (m.days) problems.push(`${where}｜${m.days} 個抽屜的日期超出標籤卡`);
    // stacked: the sign, the window and the cork board hang on the cream wall, under the beam strip; the cabinet's foot is
    // on the picture rail where the panelling starts
    if (m.parts.橫樑) for (const part of ['吊牌', '拱窗', '佈告板']) { const q = m.parts[part]; if (q && q.top < m.parts.橫樑.bottom - 2) problems.push(`${where}｜${part}壓到橫樑 ${Math.round(m.parts.橫樑.bottom - q.top)}px`); }
    if (m.parts.護牆板 && m.parts.信格櫃 && Math.abs(m.parts.信格櫃.bottom - m.parts.護牆板.top) > 4) problems.push(`${where}｜抽屜櫃下緣離護牆板 ${Math.round(m.parts.護牆板.top - m.parts.信格櫃.bottom)}px`);
    // what he says by himself as the page opens must not cover the cork board, the cabinet or the sign either
    if (!m.said) problems.push(`${where}｜一進來小精靈沒有說話`);
    else for (const part of ['佈告板', '信格櫃', '吊牌', '郵筒', '郵筒牌']) if (m.parts[part] && overlap(m.said, m.parts[part])) problems.push(`${where}｜一進來的對話框蓋到${part}`);
    // (and never over the elf's head: the top 45% of him, where he stands to talk)
    if (m.said && m.parts.小精靈) { const e = m.parts.小精靈, head = { ...e, bottom: e.top + (e.bottom - e.top) * .45 }; if (overlap(m.said, head)) problems.push(`${where}｜一進來的對話框蓋到小精靈的頭`); }
    // ring the bell: the elf comes back and his bubble must not cover the cork board, the cabinet or the sign
    const bell = page.locator('button[aria-label="按服務鈴"]');
    if (await bell.isVisible()) {
      await bell.scrollIntoViewIfNeeded(); await bell.click(); await page.waitForTimeout(1600);
      const said = await page.evaluate(() => { const r = document.querySelector('main [class*="_bubble_"]')?.getBoundingClientRect(); return r && { left: r.left + scrollX, top: r.top + scrollY, right: r.right + scrollX, bottom: r.bottom + scrollY }; });
      if (!said) problems.push(`${name}｜${count} 封｜按鈴沒有出現對話框`);
      else for (const part of ['佈告板', '信格櫃', '吊牌', '郵筒', '郵筒牌']) {
        const q = m.parts[part]; if (!q) continue;
        const x = Math.min(said.right, q.right) - Math.max(said.left, q.left), y = Math.min(said.bottom, q.bottom) - Math.max(said.top, q.top);
        if (x > 2 && y > 2) problems.push(`${name}｜${count} 封｜對話框蓋到${part} ${Math.round(x)}×${Math.round(y)}px`);
      }
      if (said && (said.left < 0 || said.right > m.width)) problems.push(`${name}｜${count} 封｜對話框超出畫面左右`);
    }
    for (const e of errors) problems.push(`${where}｜錯誤 ${e}`);
    for (const [a, b] of PAIRS) {
      const p = m.parts[a], q = m.parts[b]; if (!p || !q) continue;
      const x = Math.min(p.right, q.right) - Math.max(p.left, q.left), y = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
      if (x > 2 && y > 2) problems.push(`${where}｜${a}和${b}重疊 ${Math.round(x)}×${Math.round(y)}px`);
    }
    for (const [part, r] of Object.entries(m.parts)) if (r && part !== '櫃檯' && (r.left < -1 || r.right > m.width + 1)) problems.push(`${where}｜${part}超出畫面左右`);
    if (m.scrollWidth > m.width + 1) problems.push(`${where}｜頁面可以左右捲動（${m.scrollWidth} > ${m.width}）`);
    if (m.squeezed.length) problems.push(`${where}｜通行證的字擠出來：${m.squeezed.join('、')}`);
    if (m.spill.length) problems.push(`${where}｜佈告板上的東西跑出框：${m.spill.join('、')}`);
    if (m.hidden > 12) problems.push(`${where}｜佈告板放不下，要捲動才看得到 ${m.hidden}px`);
    if (m.wraps.length) problems.push(`${where}｜通行證斷行：${m.wraps.join('、')}`);
    if (m.slots && m.slots.shown + 2 < Math.min(2, Math.ceil(m.slots.cells / m.slots.columns)) * m.slots.cell) problems.push(`${where}｜信格看不到兩整排（高 ${m.slots.shown}px，一格 ${Math.round(m.slots.cell)}px）`);
    table.push(`${where}｜${m.slots ? `${m.slots.columns} 欄、${m.slots.cells} 格、一格 ${Math.round(m.slots.cellWidth)}px 寬、看得到 ${(m.slots.shown / m.slots.cell).toFixed(1)} 排` : '沒有信格'}`);
    if (shots) await page.screenshot({ path: `${shots}/${name.replace(/[\s×]/g, '-')}-${count}.png`, fullPage: true });
    await context.close();
  }
}
await browser.close();
console.log(table.join('\n'));
console.log(problems.length ? `\n有 ${problems.length} 個問題：\n${problems.join('\n')}` : '\n版面沒有問題');
process.exit(problems.length ? 1 : 0);
