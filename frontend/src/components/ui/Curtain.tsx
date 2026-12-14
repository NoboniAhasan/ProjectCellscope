import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { ChevronsLeftRight } from 'lucide-react';
import { cn } from '../../lib/cn';

/** Draggable before/after reveal. `left` is shown on the left of the divider, `right` on the right. */
export function Curtain({
  left,
  right,
  aspect,
  leftLabel = 'Before',
  rightLabel = 'After',
  initial = 50,
  className,
}: {
  left: ReactNode;
  right: ReactNode;
  aspect: number;
  leftLabel?: string;
  rightLabel?: string;
  initial?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(initial);
  const drag = useRef(false);

  const move = (clientX: number) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    setPos(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100)));
  };
  const down = (e: PointerEvent) => {
    drag.current = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    move(e.clientX);
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.stopPropagation(); // don't also step the Pipeline Lab's own ←/→ shortcut
      setPos((p) => Math.min(100, Math.max(0, p + (e.key === 'ArrowRight' ? 3 : -3))));
    }
  };

  return (
    <div
      ref={ref}
      className={cn('relative w-full touch-none select-none overflow-hidden rounded-2xl border border-white/10 bg-ink-950', className)}
      style={{ aspectRatio: String(aspect) }}
      onPointerDown={down}
      onPointerMove={(e) => drag.current && move(e.clientX)}
      onPointerUp={() => (drag.current = false)}
      onPointerCancel={() => (drag.current = false)}
    >
      <div className="absolute inset-0">{left}</div>
      <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${pos}%)` }}>
        {right}
      </div>
      <span className="image-label pointer-events-none absolute left-3 top-3 px-2.5 py-1 text-[11px] font-medium text-white">{leftLabel}</span>
      <span className="image-label pointer-events-none absolute right-3 top-3 px-2.5 py-1 text-[11px] font-medium text-white">{rightLabel}</span>
      <div className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white/90 shadow-[0_0_16px_2px_rgba(255,255,255,0.6)]" style={{ left: `${pos}%` }} />
      <div
        role="slider"
        tabIndex={0}
        aria-label="Reveal slider"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pos)}
        onKeyDown={key}
        className="absolute top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize items-center justify-center rounded-full border border-white/40 bg-ink-900/70 text-white shadow-sm backdrop-blur-md outline-none focus-visible:ring-2 focus-visible:ring-white"
        style={{ left: `${pos}%` }}
      >
        <ChevronsLeftRight className="h-5 w-5" />
      </div>
    </div>
  );
}
