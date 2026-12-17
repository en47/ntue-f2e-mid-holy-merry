// The studio (Studio.jsx) put into the market page (js/vending.js) the way the old workshop was: mountStudio(host, options)
// returns { open, arrive, item, close, focus, destroy }. It is drawn at once (flushSync), so the market may open it straight away.
import { createRef } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import Studio from './Studio.jsx';

export function mountStudio(host, { sound = null, onBack = () => {} } = {}) {
  const root = createRoot(host), studio = createRef();
  flushSync(() => root.render(<Studio ref={studio} sound={sound} onBack={onBack} photoHost={host.closest('.vending') ?? document.body} />));
  return {
    open: (id, options) => studio.current?.open(id, options),
    arrive: () => studio.current?.arrive(),
    get item() { return studio.current?.item ?? null; },
    close: () => studio.current?.close(),
    focus: () => studio.current?.focus(),
    destroy: () => root.unmount(),
  };
}
