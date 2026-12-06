import { mountIntroBook } from './components/intro-book.js';
import { mountIntroPostcards } from './components/intro-postcards.js';
import { showInfo } from './components/info-dialog.js';
import { decoratePage, mountBackdrop, mountBookArt, tagArt } from './components/intro-art.js';
import { drawCoin, drawPiece } from './components/intro-scenes.js';
import { mountMapArt, mountScrollArt } from './components/intro-map.js';
import { paperLayer } from './components/paper-art.js';
import { mountIntroScroll } from './components/intro-scroll.js';
import { mountHarbor } from './components/intro-harbor.js';
import { postcardScenes } from './components/intro-postcard-art.js';
import { introCultures } from './data/intro-cultures.js';

// Mounted by the React page (src/pages) when its route opens, unmounted when it closes (docs/REACT-SHELL.md): what the
// page used to release on `pagehide` is released by the returned function, and its listeners on the window and the
// document go with it.
export function mount() {
  const unmounting = new AbortController(), teardowns = [];
  const listen = (target, type, listener, options = {}) => target.addEventListener(type, listener, { ...(typeof options === 'boolean' ? { capture: options } : options), signal: options.signal && AbortSignal.any ? AbortSignal.any([options.signal, unmounting.signal]) : options.signal ?? unmounting.signal });

  // The Header is static: the first screen's height excludes its measured height.
  const main=document.querySelector('.intro-main');
  const measureHeader=()=>main.style.setProperty('--intro-header-height',`${document.querySelector('.site-header').getBoundingClientRect().height}px`);
  measureHeader();
  const headerSize=new ResizeObserver(measureHeader);headerSize.observe(document.querySelector('.site-header'));
  const storybook=document.querySelector('#intro-storybook');
  mountBackdrop(storybook.querySelector('.intro-story-bg'));
  mountBookArt(storybook);
  // The page sets its scene once the paper is decoded, like Home and Game.
  const artwork=[...storybook.querySelectorAll('.pop img')].map(image=>image.decode().catch(()=>{}));
  Promise.race([Promise.all(artwork),new Promise(resolve=>setTimeout(resolve,1500))]).then(()=>storybook.classList.add('is-opening'));
  const book=mountIntroBook(storybook,{art:{page:decoratePage,piece:drawPiece,coin:drawCoin}});
  const postcards=mountIntroPostcards(document.querySelector('.intro-main'),{scenes:postcardScenes});
  paperLayer(document.querySelector('.intro-post-action'),'0 0 240 106','tag-art',tagArt('#a84a42','#853a34'),{paper:{scale:.7,grain:.45,shadow:.24},eager:true,preserveAspectRatio:'none'});
  const cultures=document.querySelector('#christmas-cultures');
  mountScrollArt(cultures);
  const harbor=mountHarbor(cultures);
  paperLayer(cultures.querySelector('.intro-letter-open'),'0 0 240 106','tag-art',tagArt('#a84a42','#853a34'),{paper:{scale:.7,grain:.45,shadow:.24},eager:true,preserveAspectRatio:'none'});
  const scroll=mountIntroScroll(cultures,{sleigh:mountMapArt(cultures.querySelector('.intro-map-canvas'))});
  // Linked to one country from elsewhere (the advent house on the Santa page links intro.html#finland): once the page shows,
  // the map unrolls and, when it has landed, that country's postcard opens.
  const linked=introCultures.find(culture=>culture.id===location.hash.slice(1));let visiting=0;
  const visit=()=>{scroll.open();visiting=setTimeout(()=>postcards.open(linked.id,document.querySelector(`.intro-map-pin[data-country="${linked.id}"]`)),1300);};
  if(linked){if(document.documentElement.classList.contains('is-loading'))addEventListener('site-loader:done',visit,{once:true});else visit();}
  // Localized, up-to-date Intro help without changing other pages' shared module.
  const info={accessibility:['Site Accessibility',[['鍵盤操作','可用 Tab 選取按鈕，Enter 或空白鍵操作。'],['故事書','選取故事書後，可用左右方向鍵翻章。'],['地圖與明信片','地圖上的九個紅點可打開文化明信片，下方國家名稱也能操作；明信片可按 Escape 關閉。'],['減少動態','支援系統的減少動態設定，動畫停用時內容及互動仍可使用。']]]};
  const help=event=>{const button=event.target.closest('[data-info]');if(!button)return;const item=info[button.dataset.info];if(!item)return;event.stopImmediatePropagation();showInfo(document.querySelector('#info-dialog'),...item);};
  listen(document, 'click',help,true);
  teardowns.push(event=>{if(event.persisted)return;clearTimeout(visiting);book.destroy();postcards.destroy();scroll.destroy();harbor.destroy();headerSize.disconnect();document.removeEventListener('click',help,true);});

  return () => { for (const teardown of teardowns.splice(0)) teardown({ persisted: false }); unmounting.abort(); };
}
