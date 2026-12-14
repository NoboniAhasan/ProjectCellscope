import { useEffect, useRef } from 'react';
import type { RenderedView } from '../../lib/imaging/pipelineRender';

export function StageCanvas({ view, className = 'h-full w-full' }: { view: RenderedView | null; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || !view) return;
    c.width = view.width;
    c.height = view.height;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(view.width, view.height);
    img.data.set(view.data);
    ctx.putImageData(img, 0, 0);
  }, [view]);
  return <canvas ref={ref} className={className} />;
}
