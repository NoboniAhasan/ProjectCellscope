import { forwardRef, type HTMLAttributes, type MouseEvent } from 'react';
import { cn } from '../../lib/cn';

interface Props extends HTMLAttributes<HTMLDivElement> {
  strong?: boolean;
  spotlight?: boolean;
}

/** Frosted-glass surface with an optional cursor-following highlight. */
export const GlassCard = forwardRef<HTMLDivElement, Props>(function GlassCard(
  { className, strong, spotlight = true, onMouseMove, ...rest },
  ref,
) {
  const handle = (e: MouseEvent<HTMLDivElement>) => {
    if (spotlight) {
      const r = e.currentTarget.getBoundingClientRect();
      e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
      e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
    }
    onMouseMove?.(e);
  };
  return (
    <div
      ref={ref}
      onMouseMove={handle}
      className={cn(strong ? 'glass-strong' : 'glass', spotlight && 'spot', className)}
      {...rest}
    />
  );
});
