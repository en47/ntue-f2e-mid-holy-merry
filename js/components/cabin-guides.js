// Pencilled guides on Santa's page (docs/SANTA-GUIDES.md): when a thing that wants a particular touch first comes into
// reach (data/cabin-guides.js), a little pinned slip says what to do with it and a dashed red-pencil line runs from the slip
// to it, ending in a dot. Once it has been touched it is not shown again on this browser. One at a time; it follows the
// thing while it shows (the cards slide and the view moves), and goes when the thing goes. Not a hint: it says only how
// the thing is worked, never what the answer is.
import { GUIDES, GUIDES_KEY } from '../data/cabin-guides.js';

// (the line is an SVG, which has no `hidden` property of its own: it is shown and hidden by the attribute)
const NS = 'http://www.w3.org/2000/svg';
const seen = () => { try { return new Set(JSON.parse(localStorage.getItem(GUIDES_KEY) ?? '[]')); } catch { return new Set(); } };
const remember = set => { try { localStorage.setItem(GUIDES_KEY, JSON.stringify([...set])); } catch { /* shown again next time */ } };
// (seen: has a size, is not hidden or faded out, nor in a hidden or inert part of the page)
const visible = node => { const box = node.getBoundingClientRect(), look = getComputedStyle(node); return box.width > 0 && box.height > 0 && !node.closest('[hidden], [inert]') && look.visibility !== 'hidden' && Number(look.opacity) > .1; };
// (and really there to be touched: the topmost thing at its middle is it, not something over it or a copy sliding away)
const reachable = node => { const box = node.getBoundingClientRect(), top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2); return Boolean(top && (top === node || node.contains(top))); };

export function mountGuides(stage) {
  const done = seen(), slip = document.createElement('p'), line = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path'), dot = document.createElementNS(NS, 'circle'), ring = document.createElementNS(NS, 'circle');
  slip.className = 'cabin-guide'; slip.hidden = true; slip.setAttribute('aria-hidden', 'true');
  line.classList.add('cabin-guide-line'); line.setAttribute('aria-hidden', 'true'); line.setAttribute('hidden', ''); dot.setAttribute('r', '3.5'); ring.classList.add('cabin-guide-ring'); line.append(ring, path, dot);
  stage.append(line, slip);
  const CARD = '.cabin-letter, .secret-card, article.gearbox, [role="dialog"]', GAP = 22, EDGE = 8;
  let showing = null, target = null, frame = 0, queued = 0;
  const events = new AbortController();
  function hide() { showing = target = null; slip.hidden = true; line.setAttribute('hidden', ''); cancelAnimationFrame(frame); frame = 0; }
  // Where the slip goes, so it covers nothing of the card the thing is on: beside the card, on the side nearer the thing
  // (a wide screen). On a phone the card fills the screen: no slip, the pencil line runs from the card's own line saying
  // how (`from`) to the thing. A thing on no card (out in the yard) has the slip just above (or below) it. Either way a
  // dashed pencil ring goes round the thing.
  function beside(box, card, to, w, h) {
    const tx = to.left + to.width / 2, ty = to.top + to.height / 2;
    const sides = [card.left - w - GAP, card.right + GAP].filter(x => x >= EDGE && x + w <= box.width - EDGE);
    sides.sort((a, b) => Math.abs(a + w / 2 - tx) - Math.abs(b + w / 2 - tx));
    return sides.length ? { x: sides[0], y: Math.min(box.height - h - EDGE, Math.max(EDGE, ty - h / 2)) } : null;
  }
  function place() {
    frame = 0;
    if (!target || !target.isConnected || !visible(target) || !reachable(target)) { hide(); check(); return; }
    const box = stage.getBoundingClientRect(), shift = r => ({ left: r.left - box.left, right: r.right - box.left, top: r.top - box.top, bottom: r.bottom - box.top, width: r.width, height: r.height });
    const to = shift(target.getBoundingClientRect()), holder = target.closest(CARD), card = holder ? shift(holder.getBoundingClientRect()) : to;
    const w = slip.offsetWidth, h = slip.offsetHeight, side = holder ? beside(box, card, to, w, h) : null;
    let s = null;
    if (side) { Object.assign(slip.style, { left: `${side.x.toFixed(1)}px`, top: `${side.y.toFixed(1)}px` }); slip.classList.remove('is-away'); s = { left: side.x, right: side.x + w, top: side.y, bottom: side.y + h }; }
    else if (!holder) {
      const above = to.top - h - 46 > EDGE, x = Math.min(box.width - w - EDGE, Math.max(EDGE, to.left + to.width / 2 - w / 2)), y = above ? to.top - h - 40 : to.bottom + 40;
      Object.assign(slip.style, { left: `${x.toFixed(1)}px`, top: `${y.toFixed(1)}px` }); slip.classList.remove('is-away'); s = { left: x, right: x + w, top: y, bottom: y + h };
    } else { slip.classList.add('is-away'); const words = showing.from && holder.querySelector(showing.from); s = words && visible(words) ? shift(words.getBoundingClientRect()) : null; }
    const tx = to.left + to.width / 2, ty = to.top + to.height / 2, r = Math.min(46, Math.max(to.width, to.height) / 2 + 7);
    ring.setAttribute('cx', tx.toFixed(1)); ring.setAttribute('cy', ty.toFixed(1)); ring.setAttribute('r', r.toFixed(1));
    if (s) {
      const from = s.right < tx - r ? [s.right + 4, (s.top + s.bottom) / 2] : s.left > tx + r ? [s.left - 4, (s.top + s.bottom) / 2] : [Math.min(s.right - 14, Math.max(s.left + 14, tx)), s.bottom < ty ? s.bottom + 3 : s.top - 3];
      const angle = Math.atan2(from[1] - ty, from[0] - tx), end = [tx + Math.cos(angle) * r, ty + Math.sin(angle) * r], bow = (from[0] < end[0] ? 1 : -1) * 14;
      path.setAttribute('d', `M${from[0].toFixed(1)} ${from[1].toFixed(1)}Q${((from[0] + end[0]) / 2 + bow).toFixed(1)} ${((from[1] + end[1]) / 2).toFixed(1)} ${end[0].toFixed(1)} ${end[1].toFixed(1)}`);
      dot.setAttribute('cx', end[0].toFixed(1)); dot.setAttribute('cy', end[1].toFixed(1)); path.removeAttribute('visibility'); dot.removeAttribute('visibility');
    } else { path.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); }
    frame = requestAnimationFrame(place);
  }
  // The first guide not yet used whose thing is in reach is the one shown.
  function check() {
    queued = 0;
    if (showing && target?.isConnected && visible(target) && reachable(target)) return;
    for (const guide of GUIDES) {
      if (done.has(guide.id)) continue;
      const node = [...stage.querySelectorAll(guide.target)].find(each => visible(each) && reachable(each));
      if (!node) continue;
      showing = guide; target = node; slip.textContent = guide.words; slip.hidden = false; line.removeAttribute('hidden');
      if (!frame) frame = requestAnimationFrame(place);
      return;
    }
    hide();
  }
  const soon = () => { if (!queued) queued = requestAnimationFrame(check); };
  const watch = new MutationObserver(soon); watch.observe(stage, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'disabled'] });
  // Used: a touch on it (or on any of its kind) puts it away for good.
  stage.addEventListener('pointerdown', event => {
    if (!showing || !event.target.closest?.(showing.target)) return;
    done.add(showing.id); remember(done); hide(); soon();
  }, { capture: true, signal: events.signal });
  // (a thing may come within reach with nothing in the page changing, as a card finishes sliding in: looked for again now and then)
  const again = setInterval(() => { if (!showing && !document.hidden) soon(); }, 1000);
  soon();
  return { destroy() { clearInterval(again); events.abort(); watch.disconnect(); cancelAnimationFrame(frame); cancelAnimationFrame(queued); slip.remove(); line.remove(); } };
}
