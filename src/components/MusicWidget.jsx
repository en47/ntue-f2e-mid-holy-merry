// The music button and its panel (js/components/music-player.js), mounted once for the whole visit: with the router the
// song goes on from page to page.
import { memo, useEffect } from 'react';
import { mountMusic } from '../../js/components/music-player.js';

const Markup = memo(function Markup() {
  return (
    <div className="music-widget">
      <section className="music-panel" id="music-panel" hidden aria-labelledby="music-title">
        <h2 id="music-title" lang="en">Christmas Songs</h2>
        <fieldset className="music-options"><legend className="sr-only">選擇背景音樂</legend><div id="music-options" /></fieldset>
        <fieldset className="music-modes" id="music-modes"><legend className="sr-only">播放方式</legend><label><input type="radio" name="music-mode" value="next" /><span>自動下一首</span></label><label><input type="radio" name="music-mode" value="repeat" /><span>重複這首</span></label></fieldset>
        <label className="music-volume" htmlFor="music-volume">音量</label><input id="music-volume" type="range" min="0" max="1" step=".05" defaultValue=".3" />
        <p className="hint" id="music-status" role="status">音樂已關閉。</p>
      </section>
      <button className="music-toggle" id="music-toggle" type="button" aria-expanded="false" aria-controls="music-panel" aria-label="開啟音樂選單" />
      <audio id="site-audio" preload="none" />
    </div>
  );
});
export default function MusicWidget() {
  useEffect(() => { const music = mountMusic(); return () => music.destroy(); }, []);
  return <Markup />;
}
