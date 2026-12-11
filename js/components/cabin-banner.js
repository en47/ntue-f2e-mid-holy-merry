// The title of a card in Santa's village: a red paper ribbon across its top, swallow-tailed, a sprig of holly at one end
// and a gold star at the other, its words in English in the sign letters (StorySign); the card's own name in Chinese is
// kept for screen readers. One ribbon, drawn once a card, for every titled card on the page (data/cabin-titles.js).
import { holly, paperLayer, shape } from './paper-art.js';

const PAPER = { paper: { scale: .45, grain: .45, shadow: .25 }, eager: true };
function ribbon(g) {
  for (const flip of [1, -1]) {
    const x = v => flip > 0 ? v : 320 - v;
    shape('path', { d: `M${x(4)} 24H${x(58)}V60H${x(4)}L${x(20)} 42Z`, fill: '#8a3530' }, g);
    shape('path', { d: `M${x(42)} 52H${x(58)}V60Z`, fill: '#5f2420' }, g);
  }
  shape('path', { d: 'M38 12Q160 2 282 12V52Q160 42 38 52Z', fill: '#b5443c' }, g);
  shape('path', { d: 'M40 17Q160 7 280 17M40 47Q160 37 280 47', fill: 'none', stroke: '#e0b04f', 'stroke-width': 1.6 }, g);
  // (low and small enough that its leaves stay inside the ribbon's own picture: at 44, 16 × 1.1 the top leaf was cut off)
  holly(g, 40, 36, .78);
  shape('path', { d: 'M276 6L279.5 15 289 15.5 281.5 21.5 284 31 276 25.5 268 31 270.5 21.5 263 15.5 272.5 15Z', fill: '#e0b04f' }, g);
}
// `words`: [English, Chinese] (data/cabin-titles.js). Put first in `parent` unless `before` says where.
export function banner(parent, [english, chinese], { tag = 'h3', before = parent.firstChild } = {}) {
  const node = document.createElement(tag); node.className = 'card-banner'; node.setAttribute('aria-label', chinese);
  paperLayer(node, '0 0 320 70', '', ribbon, PAPER);
  const words = document.createElement('span'); words.className = 'card-banner-words'; words.lang = 'en'; words.setAttribute('aria-hidden', 'true'); words.textContent = english; node.append(words);
  parent.insertBefore(node, before); return node;
}
