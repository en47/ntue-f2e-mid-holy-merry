// The pencilled guides on Santa's page (components/cabin-guides.js, docs/SANTA-GUIDES.md): a slip saying what to do with
// the thing, joined to it by a dashed red-pencil line, the first time it is in reach; gone once it has been used. In this
// order: the first one in sight is the one shown. `from`: the card's own line saying how (on a phone, where the card
// fills the screen and a slip would lie over it, the pencil line runs from there instead).
export const GUIDES = [
  { id: 'hoist', target: '.hoist-crank', words: '按住把手轉圈，把乾草吊上去' },
  { id: 'feed', target: '.feed-basket .play-item', words: '拖到麋鹿嘴邊，或點一下就餵' },
  { id: 'log', target: '.shift-tool:not(:disabled)', words: '先點工具，再點交接表', from: '.shift-note' },
  { id: 'rack', target: '.rack-pile .rack-letter', words: '把信拖進當晚值班的人那一格', from: '.rack-rule' },
  { id: 'sleigh', target: '.sleigh-pile .sleigh-sack[data-next]', words: '照路線：最後一站的袋子先放', from: '.sleigh-rule' },
  { id: 'gear', target: '.gearbox-piece', words: '先點齒輪，再點軸釘', from: '.gearbox-guide' },
  { id: 'crank', target: '.gearbox-crank.is-ready', words: '按住曲柄轉一轉', from: '.gearbox-guide' },
  { id: 'musicbox', target: '.musicbox-knob', words: '按住鑰匙，順時針轉' },
];
export const GUIDES_KEY = 'holy-merry:cabin:guides';
