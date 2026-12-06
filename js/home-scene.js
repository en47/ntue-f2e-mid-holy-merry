import { mountHomeScene } from './components/home-scene.js';

// Mounted by the React page (src/pages) when its route opens, unmounted when it closes (docs/REACT-SHELL.md): what the
// page used to release on `pagehide` is released by the returned function, and its listeners on the window and the
// document go with it.
export function mount() {
  const unmounting = new AbortController(), teardowns = [];
  const listen = (target, type, listener, options = {}) => target.addEventListener(type, listener, { ...(typeof options === 'boolean' ? { capture: options } : options), signal: options.signal && AbortSignal.any ? AbortSignal.any([options.signal, unmounting.signal]) : options.signal ?? unmounting.signal });

  // The pop-up opening replays once its sheets are decoded, so nothing unfolds half-painted.
  const storybook = document.querySelector('.storybook');
  storybook.classList.add('is-preparing');
  mountHomeScene(storybook).then(() => {
    storybook.classList.remove('is-preparing');
    document.querySelector('#replay-story').click();
  });
  // Replaying the opening also replays the title; the automatic start above must not.
  document.querySelector('#replay-story').addEventListener('click', event => {
    if (!event.isTrusted) return;
    storybook.classList.remove('title-ready'); void storybook.offsetWidth; storybook.classList.add('title-ready');
  });

  return () => { for (const teardown of teardowns.splice(0)) teardown({ persisted: false }); unmounting.abort(); };
}
