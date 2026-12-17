// Santa 驗收腳本共用的遮擋與觸控檢查（第 7 階段）。只有設定 AUDIT=檔名 時才會跑：每到一個截圖時機，就檢查畫面上
// 看得到的按鈕與卡片文字——
// - small：手機上手指點得到的範圍小於 44×44 的按鈕（從中間往外探，看不見的放大範圍也算；停用的不算）。
// - covered／text：卡片裡的按鈕或文字，被卡片以外的東西（口袋、線索本、返回鍵、字幕……）蓋住。
//   卡片打開時，後面的場景先不檢查（口袋、線索本、返回鍵照樣檢查），場景上的點擊區被卡片蓋住也不算。
// - outside：按鈕跑出畫面左右。
// - talk-hidden：字幕、接下來便條、完成章、提示被卡片或結局劇場蓋住（2026-12-12 使用者回報）。
// 整個舞台本身（`.cabin-gesture`，拖曳環顧用）不算按鈕。
// 結果依「問題＋元素＋蓋住它的東西」合併，記下在哪些時機出現，結束時寫成 JSON。
import fs from 'node:fs';

export function auditor(page, { mobile, width, script }) {
  const file = process.env.AUDIT;
  if (!file) return async () => {};
  const found = new Map();
  process.on('exit', () => {
    let all = {}; try { all = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* first script */ }
    all[`${script}@${width}`] = [...found.values()];
    fs.writeFileSync(file, JSON.stringify(all, null, 1));
  });
  // Between the screenshots too: every 200 ms the page notes words that lie over each other or over the buttons in the
  // corners (docs/SANTA-POLISH-1212.md 11), and each check collects what was noted since.
  page.addInitScript(watchOverlaps);
  return async label => {
    const noted = await page.evaluate(() => { const all = window.__overlaps ?? []; window.__overlaps = []; return all; }).catch(() => []);
    const issues = [...noted, ...await page.evaluate(inspect, { mobile }).catch(() => [])];
    for (const issue of issues) {
      const key = `${issue.kind}|${issue.what}|${issue.by ?? ''}`;
      if (found.has(key)) found.get(key).at.push(label); else found.set(key, { ...issue, at: [label] });
    }
  };
}

// Runs in the page.
function inspect({ mobile }) {
  const FRONT = '.cabin-letter, .notebook-card, .inspect-card, .inspect-veil, .ending-theatre, .gearbox, .wardrobe, .wish-card, .chat-card';
  // While a card is open, what is behind it waits: only the card itself, and the pocket, the clue book and the way back
  // (which stay in use beside it), are checked.
  const KEPT = '.cabin-bag, .notebook-button, .cabin-back';
  const describe = node => {
    if (!node || node === document.body || node === document.documentElement) return 'page';
    const words = (node.getAttribute('aria-label') || node.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 18);
    return `${node.tagName.toLowerCase()}${[...node.classList].slice(0, 2).map(name => `.${name}`).join('')}${words ? `「${words}」` : ''}`;
  };
  const shown = node => node.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) ?? true;
  // What is left of a box once every clipping or scrolling ancestor, and the window, have cut it.
  function seen(node) {
    let { left, top, right, bottom } = node.getBoundingClientRect();
    // (a fixed button, the theatre's 跳過, is cut only by the window)
    if (getComputedStyle(node).position !== 'fixed') for (let up = node.parentElement; up && up !== document.body; up = up.parentElement) {
      const style = getComputedStyle(up);
      if (style.overflowX === 'visible' && style.overflowY === 'visible' && style.clipPath === 'none') continue;
      const box = up.getBoundingClientRect();
      left = Math.max(left, box.left); top = Math.max(top, box.top); right = Math.min(right, box.right); bottom = Math.min(bottom, box.bottom);
    }
    left = Math.max(left, 0); top = Math.max(top, 0); right = Math.min(right, innerWidth); bottom = Math.min(bottom, innerHeight);
    return right - left > 2 && bottom - top > 2 ? { left, top, right, bottom } : null;
  }
  // Points on what is seen of it: the middle, and four points a quarter in.
  const points = ({ left, top, right, bottom }) => [[.5, .5], [.25, .25], [.75, .25], [.25, .75], [.75, .75]].map(([fx, fy]) => [left + (right - left) * fx, top + (bottom - top) * fy]);
  const stage = document.querySelector('#cabin-stage'), theatre = document.querySelector('.ending-theatre');
  const roots = [stage, theatre].filter(Boolean), issues = [];
  const inGame = node => roots.some(root => root.contains(node)) && !node.closest('.cabin-explore, .sr-only');
  // Whoever covers `node` at a point, unless that is the node itself, something inside it, or what holds it.
  const coverAt = (node, [x, y]) => { const top = document.elementFromPoint(x, y); return !top || node.contains(top) || top.contains(node) ? null : top; };
  // Something covering a card's own button or words counts unless it is part of the same card or another card above it.
  const wrong = (node, by) => { const card = node.closest(FRONT); if (!card) return !by.closest(FRONT); return !card.contains(by) && !by.closest(FRONT); };
  const open = [...document.querySelectorAll('.cabin-letter, .notebook-card, .inspect-card, .gearbox, .wish-card')].some(card => roots.some(root => root.contains(card)) && shown(card)) || Boolean(theatre?.open);
  const controls = [...document.querySelectorAll('button, a[href], [role="button"], input, select, textarea, summary')].filter(node => inGame(node) && !node.matches('.cabin-gesture') && !node.disabled && shown(node) && getComputedStyle(node).pointerEvents !== 'none' && (!open || node.closest(FRONT) || node.closest(KEPT)));
  // How far from its middle a finger still lands on it, out to 30px past its edge (a larger invisible area counts).
  const reach = (node, rect) => {
    const [cx, cy] = [rect.left + rect.width / 2, rect.top + rect.height / 2], hits = (x, y) => { const top = document.elementFromPoint(x, y); return Boolean(top && node.contains(top)); };
    const out = (dx, dy, limit) => { let d = 0; while (d < limit && hits(cx + dx * (d + 1), cy + dy * (d + 1))) d++; return d; };
    return [out(-1, 0, rect.width / 2 + 30) + out(1, 0, rect.width / 2 + 30) + 1, out(0, -1, rect.height / 2 + 30) + out(0, 1, rect.height / 2 + 30) + 1];
  };
  for (const node of controls) {
    const rect = node.getBoundingClientRect(), view = seen(node);
    if (mobile && view && (rect.width < 43.5 || rect.height < 43.5)) {
      const [width, height] = reach(node, rect);
      if (width < 43.5 || height < 43.5) issues.push({ kind: 'small', what: describe(node), size: `${Math.round(width)}×${Math.round(height)}` });
    }
    if (rect.left < -1 || rect.right > innerWidth + 1) issues.push({ kind: 'outside', what: describe(node), box: [rect.left, rect.right].map(Math.round).join('–') });
    // - cut：卡片裡的按鈕或遊戲零件被卡片邊緣、捲動區或畫面切掉一部分（2026-12-17 使用者回報平板齒輪箱的齒輪被切到）；
    //   捲動區下緣淡出的那一段也算切到。
    if (node.closest(FRONT) && rect.width * rect.height > 0) {
      let shownArea = view ? (view.right - view.left) * (view.bottom - view.top) : 0;
      const fading = node.closest('.has-more'); if (view && fading) { const edge = fading.getBoundingClientRect().bottom - 35; shownArea = (view.right - view.left) * Math.max(0, Math.min(view.bottom, edge) - view.top); }
      if (shownArea / (rect.width * rect.height) < .85) issues.push({ kind: 'cut', what: describe(node), part: `${Math.round(shownArea / (rect.width * rect.height) * 100)}%` });
    }
    if (!view) continue;
    const covers = points(view).map(point => coverAt(node, point)).filter(by => by && wrong(node, by));
    if (covers.length) issues.push({ kind: 'covered', what: describe(node), by: describe(covers[0].closest('button, a, .cabin-bag, .notebook-button, .cabin-back, .cabin-caption, .cabin-chat, .music-toggle, ' + FRONT) ?? covers[0]), part: `${covers.length}/5` });
  }
  // The words on an open card, and the caption.
  // Words that let taps through (the caption) can never be found under a point, so they are not checked this way.
  const words = [...document.querySelectorAll(`:is(${FRONT}) :is(p, li, h2, h3, h4, label, strong), .cabin-caption`)].filter(node => inGame(node) && shown(node) && node.textContent.trim() && !node.closest('.sr-only') && getComputedStyle(node).pointerEvents !== 'none');
  for (const node of words) {
    const view = seen(node); if (!view) continue;
    const covers = points(view).map(point => coverAt(node, point)).filter(by => by && wrong(node, by));
    if (covers.length >= 2) issues.push({ kind: 'text', what: describe(node), by: describe(covers[0].closest('button, a, .cabin-bag, .notebook-button, .cabin-back, .cabin-caption, .cabin-chat, .music-toggle, ' + FRONT) ?? covers[0]), part: `${covers.length}/5` });
  }
  // What is said (the caption, the clue book's next note, the job stamp, the hints) hidden under a card or the theatre
  // (the user, 2026-12-12: after a game was done and before its card was closed, what was said sat behind the card).
  // Words that let taps through cannot be found under a point, so for a moment they are made to catch them.
  for (const node of document.querySelectorAll('.cabin-caption, .notebook-next, .volunteer-stamp, .reindeer-bubble, .hearth-hint, .hoist-hint, .cabin-tip')) {
    if (!roots.some(root => root.contains(node)) || !shown(node) || !(node.textContent.trim() || node.matches('.volunteer-stamp'))) continue;
    const view = seen(node); if (!view) continue;
    const before = node.style.pointerEvents; node.style.pointerEvents = 'auto';
    const under = points(view).map(([x, y]) => document.elementFromPoint(x, y)).filter(top => top && !node.contains(top) && top.closest(FRONT) && !top.closest(FRONT).contains(node));
    node.style.pointerEvents = before;
    if (under.length >= 2) issues.push({ kind: 'talk-hidden', what: describe(node), by: describe(under[0].closest(FRONT)), part: `${under.length}/5` });
  }
  // - scrolls：遊戲卡（齒輪箱、換裝）要捲動才看得完整，玩的東西不該要捲。
  for (const body of document.querySelectorAll('.gearbox-body, .wardrobe-items')) if (inGame(body) && shown(body) && body.scrollHeight > body.clientHeight + 4) issues.push({ kind: 'scrolls', what: describe(body.closest(FRONT) ?? body), part: `${body.scrollHeight}/${body.clientHeight}` });
  return issues;
}

// Runs in the page from its start: words up at the same moment that lie over each other (the caption, the clue book's
// note, the hints, a bubble) or over the corner buttons; and the caption lying over a card (allowed only with no room
// above or below the card, so noted as its own kind).
function watchOverlaps() {
  window.__overlaps = []; const seen = new Set();
  const WORDS = '.cabin-caption, .notebook-next, .reindeer-bubble, .hearth-hint, .hoist-hint, .cabin-tip:not(.is-gone)';
  const CORNERS = '.notebook-button, .cabin-back, .chat-fold, .bag-pocket, .music-toggle';
  const CARDS = '.cabin-letter, .notebook-card, .inspect-card, .gearbox, .wardrobe, .wish-card, .chat-card';
  const up = node => !node.hidden && !node.classList.contains('is-leaving') && node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden' && Number(getComputedStyle(node).opacity) > .3;
  const name = node => `${node.className.split(' ')[0]}「${(node.textContent || node.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 14)}」`;
  const share = (a, b) => { const x = Math.min(a.right, b.right) - Math.max(a.left, b.left), y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); return x > 0 && y > 0 ? x * y / Math.min(a.width * a.height, b.width * b.height) : 0; };
  const note = (kind, a, b) => { const key = `${kind}|${name(a)}|${name(b)}`; if (seen.has(key)) return; seen.add(key); window.__overlaps.push({ kind, what: name(a), by: name(b), part: 'live' }); };
  // A caption that comes and goes again and again with the same words (it flickered at a card's edge, 2026-12-13).
  // (flips right after a tap or a key are the caption answering the visitor, not flickering)
  // How long after the last caption came the clue book's note slides out (2026-12-14: it waited seven or eight seconds).
  let captionAt = 0, captionText = '', noteUp = false;
  setInterval(() => {
    const caption = document.querySelector('.cabin-caption'), noteNode = document.querySelector('.notebook-next');
    if (caption && !caption.hidden && caption.textContent !== captionText) { captionText = caption.textContent; captionAt = Date.now(); }
    const up = Boolean(noteNode && !noteNode.hidden && !noteNode.classList.contains('is-leaving'));
    if (up && !noteUp) window.__overlaps.push({ kind: 'note-after-caption', what: (noteNode.textContent || '').slice(0, 14), by: `${((Date.now() - captionAt) / 1000).toFixed(1)}s after「${captionText.slice(0, 12)}」`, part: 'live' });
    noteUp = up;
  }, 100);
  const flips = [];
  let lastShown = null, acted = 0;
  for (const type of ['pointerdown', 'keydown', 'click']) document.addEventListener(type, () => { acted = Date.now(); }, true);
  setInterval(() => {
    const caption = document.querySelector('.cabin-caption'); if (!caption) return;
    const shown = !caption.hidden && !caption.classList.contains('is-leaving');
    if (lastShown !== null && shown !== lastShown && Date.now() - acted > 400) flips.push({ at: Date.now(), text: caption.textContent });
    lastShown = shown;
    const recent = flips.filter(flip => Date.now() - flip.at < 3000);
    if (recent.length >= 4 && recent.every(flip => flip.text === recent[0].text)) note('caption-flicker', caption, caption);
  }, 50);
  setInterval(() => {
    const stage = document.querySelector('#cabin-stage'); if (!stage) return;
    const words = [...stage.querySelectorAll(WORDS)].filter(up), corners = [...document.querySelectorAll(CORNERS)].filter(up), cards = [...stage.querySelectorAll(CARDS)].filter(up);
    // A card taller than the stage, or that has to be scrolled to be read whole (2026-12-13: 1440 × 700).
    for (const card of cards) {
      const box = card.getBoundingClientRect(), frame = stage.getBoundingClientRect();
      if (box.top < frame.top - 2 || box.bottom > frame.bottom + 2) note('card-off-stage', card, stage);
      else { const scroller = [card, ...card.querySelectorAll('*')].find(node => /(auto|scroll)/.test(getComputedStyle(node).overflowY) && node.scrollHeight > node.clientHeight + 4); if (scroller) note('card-scrolls', card, scroller); }
    }
    words.forEach((a, i) => {
      const box = a.getBoundingClientRect();
      for (const b of words.slice(i + 1)) if (share(box, b.getBoundingClientRect()) > .04) note('words-overlap', a, b);
      for (const b of corners) if (!b.contains(a) && share(box, b.getBoundingClientRect()) > .04) note('words-on-corner', a, b);
      for (const b of cards) if (!b.contains(a) && share(box, b.getBoundingClientRect()) > .04) note('words-on-card', a, b);
    });
  }, 200);
}

