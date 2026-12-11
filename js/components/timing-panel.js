// 載入計時表：網址帶 ?timing 才出現（之後同一個分頁換頁都留著，?timing=off 關掉），給在真的手機上找出慢在哪一步用。
// 每次換頁從 Loading 蓋上（site-loader.js 的 hm:cover 標記）開始計時，列出：各步驟的標記（performance.mark('hm:…')）、
// 畫面卡住超過 0.25 秒的地方（iPhone 沒有 longtask 可量，這裡用計時器的延遲量）、最花時間的檔案與它是下載、快取還是經 Service Worker。
const KEY = 'holy-merry:timing';

export function timingWanted(search = location.search) {
  const value = new URLSearchParams(search).get('timing');
  try { if (value === 'off') sessionStorage.removeItem(KEY); else if (value !== null) sessionStorage.setItem(KEY, '1'); return sessionStorage.getItem(KEY) === '1'; } catch { return value !== null && value !== 'off'; }
}

const seconds = ms => (ms / 1000).toFixed(2);
const short = url => { const name = decodeURIComponent(url.split('?')[0].split('/').pop() || url); return name.length > 26 ? `${name.slice(0, 12)}…${name.slice(-12)}` : name; };

export function mountTimingPanel() {
  const panel = document.createElement('pre');
  panel.setAttribute('aria-hidden', 'true');
  Object.assign(panel.style, { position: 'fixed', left: '4px', top: '64px', zIndex: 2147483647, margin: 0, padding: '6px 8px', maxWidth: 'calc(100vw - 8px)', maxHeight: '70vh', overflow: 'auto',
    font: '11px/1.35 ui-monospace, Menlo, monospace', color: '#203038', background: 'rgba(255, 251, 237, .92)', border: '1px solid #c3dce5', borderRadius: '6px', pointerEvents: 'auto', whiteSpace: 'pre' });
  const stalls = [];
  let last = performance.now();
  setInterval(() => { const now = performance.now(), gap = now - last - 100; if (gap > 250) stalls.push({ at: last, gap }); last = now; }, 100);

  function render() {
    const covers = performance.getEntriesByType('mark').filter(mark => mark.name.startsWith('hm:cover:'));
    const cover = covers.at(-1); if (!cover) return;
    const t0 = cover.startTime, after = entry => entry.startTime >= t0 - 1;
    const lines = [`⏱ ${cover.name.slice(9)}　${new Date(performance.timeOrigin + t0).toLocaleTimeString()}`, ` 0.00 Loading 蓋上（點下去）`];
    for (const mark of performance.getEntriesByType('mark').filter(after)) if (mark.name.startsWith('hm:') && mark !== cover) lines.push(`${seconds(mark.startTime - t0).padStart(5)} ${mark.name.slice(3)}`);
    const stuck = stalls.filter(stall => stall.at >= t0 - 1);
    if (stuck.length) lines.push(`卡住：${stuck.slice(0, 8).map(stall => `${seconds(stall.gap)}s@${seconds(stall.at - t0)}`).join(' ')}`);
    const files = performance.getEntriesByType('resource').filter(after);
    const downloaded = files.reduce((sum, file) => sum + (file.transferSize || 0), 0);
    lines.push(`檔案 ${files.length} 個，下載 ${(downloaded / 1e6).toFixed(2)} MB（SW 是經 Service Worker 轉手、量不到大小）`);
    for (const file of [...files].sort((a, b) => b.duration - a.duration).slice(0, 8)) {
      const size = file.transferSize || file.encodedBodySize || 0, how = file.transferSize > 0 ? '下載' : file.workerStart > 0 ? 'SW' : '快取';
      lines.push(`${seconds(file.responseEnd - t0).padStart(5)} ${short(file.name).padEnd(26)} ${String(Math.round(size / 1024)).padStart(5)}KB ${seconds(file.duration)}s ${how}`);
    }
    panel.textContent = lines.join('\n');
  }
  document.body.append(panel);
  setInterval(render, 500); render();
}
