// A piece of paper on the page (js/components/paper-art.js): its drawing is cut once into a picture, like every other
// piece of paper on the site, and cut again only when the drawing changes.
import { useEffect, useRef } from 'react';
import { paperLayer } from '../../js/components/paper-art.js';
import { PAPER } from '../../js/components/north-pole-art.js';

export default function PaperArt({ box, draw, className = '', paper = PAPER, fit, children = null }) {
  const host = useRef(null);
  useEffect(() => {
    const node = host.current, layer = paperLayer(node, box, '', draw, { ...paper, ...(fit ? { preserveAspectRatio: fit } : {}) });
    return () => layer.remove();
  }, [box, draw, paper, fit]);
  return <span ref={host} className={className} aria-hidden={children ? undefined : 'true'}>{children}</span>;
}
