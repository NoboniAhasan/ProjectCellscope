import type { ReactNode } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '../../lib/cn';

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  id,
  size = 'md',
}: {
  value: T;
  onChange: (v: T) => void;
  options: Array<{ value: T; label: ReactNode }>;
  id: string;
  size?: 'sm' | 'md';
}) {
  const reduced = useReducedMotion();

  return (
    <Tabs.Root className="inline-flex max-w-full" value={value} onValueChange={(next) => {
      const option = options.find((item) => item.value === next);
      if (option) onChange(option.value);
    }}>
      <Tabs.List className="glass-pill inline-flex gap-0.5 p-1">
        {options.map((o) => {
          const active = o.value === value;
          return (
            <Tabs.Trigger key={o.value} value={o.value}
              className={cn(
                'relative rounded-md font-medium transition-colors',
                size === 'sm' ? 'px-3 py-1 text-xs' : 'px-4 py-1.5 text-sm',
                active ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {active && (
                <motion.span
                  layoutId={reduced ? undefined : `seg-${id}`}
                  className="absolute inset-0 rounded-md border border-primary/15 bg-primary/10"
                  transition={{ type: 'spring', damping: 30, stiffness: 400 }}
                />
              )}
              <span className="relative flex items-center gap-1.5">{o.label}</span>
            </Tabs.Trigger>
          );
        })}
      </Tabs.List>
    </Tabs.Root>
  );
}
