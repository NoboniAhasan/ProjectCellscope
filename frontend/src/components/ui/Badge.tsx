import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

type Tone = 'cyan' | 'violet' | 'pink' | 'amber' | 'green' | 'red' | 'slate' | 'lime';
const tones: Record<Tone, string> = {
  cyan: 'border-emerald-800/15 bg-[var(--sage)] text-emerald-900',
  violet: 'border-violet-800/15 bg-[var(--lilac)] text-violet-900',
  pink: 'border-rose-800/15 bg-[var(--clay)] text-rose-900',
  amber: 'border-amber-800/20 bg-[var(--sand)] text-amber-900',
  green: 'border-green-800/15 bg-[var(--sage)] text-green-900',
  red: 'border-rose-800/20 bg-rose-100 text-rose-900',
  slate: 'border-border bg-muted text-foreground/85',
  lime: 'border-lime-800/15 bg-[var(--sage)] text-lime-900',
};

export function Badge({
  tone = 'slate',
  children,
  className,
  icon,
  title,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
  icon?: ReactNode;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide',
        tones[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}

/** Required honesty marker: mock results are never presented as real analysis. */
export function DemoBadge({ className }: { className?: string }) {
  return (
    <Badge
      tone="amber"
      className={className}
      title="Browser-side demo analysis."
      icon={<span className="h-1.5 w-1.5 rounded-full bg-amber-700" />}
    >
      Demo result
    </Badge>
  );
}
