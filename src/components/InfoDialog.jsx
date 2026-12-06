// The footer's notes in the paper letter dialog (js/components/info-dialog.js draws and fills it): opened when
// ui.info names one, and closing it clears that.
import { memo, useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { showInfo as fill } from '../../js/components/info-dialog.js';
import { closeInfo } from '../store/uiSlice.js';
import { FAQ } from '../../js/data/faq.js';
import { CONTACT } from '../../js/data/contact.js';

const NOTES = {
  accessibility: ['Site Accessibility', [
    ['鍵盤操作', '可用 Tab 鍵在按鈕與連結之間移動，按 Enter 操作。'],
    ['雪橇遊戲', '開始後用上下方向鍵移動、Escape 暫停，也可以點畫面上的按鈕。'],
    ['減少動態', '支援系統的「減少動態效果」設定，動畫停用時內容與互動仍可使用。'],
    ['文字大小', '如有閱讀需求，可透過瀏覽器放大文字。'],
  ]],
  faq: ['FAQ', FAQ],
  contact: ['Contact us', CONTACT],
};
const Markup = memo(function Markup({ dialog }) {
  return <dialog id="info-dialog" aria-labelledby="info-title" ref={dialog}><button className="dialog-close" type="button" aria-label="關閉說明" onClick={() => dialog.current.close()}>×</button><h2 id="info-title" /><p id="info-content" /></dialog>;
});
export default function InfoDialog() {
  const topic = useSelector(state => state.ui.info), dispatch = useDispatch(), dialog = useRef(null);
  useEffect(() => { const closed = () => dispatch(closeInfo()), node = dialog.current; node.addEventListener('close', closed); return () => node.removeEventListener('close', closed); }, [dispatch]);
  useEffect(() => { if (topic && NOTES[topic] && !dialog.current.open) fill(dialog.current, ...NOTES[topic]); }, [topic]);
  return <Markup dialog={dialog} />;
}
