import { useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { motion, useReducedMotion } from 'framer-motion';
import { Aperture, Layers3, Scan, ScanLine } from 'lucide-react';
import { cn } from '../../lib/cn';
import { Badge } from '../ui/Badge';

const VIEWS = [
  { id: 'specimen', label: 'Specimen', icon: Aperture, description: 'Synthetic fluorescence image' },
  { id: 'outline', label: 'Outline', icon: ScanLine, description: 'Illustrative candidate-cell outlines' },
] as const;

const outlines = [
  { cx: 640, cy: 525, rx: 103, ry: 53, angle: -28 },
  { cx: 884, cy: 403, rx: 93, ry: 47, angle: -32 },
  { cx: 1031, cy: 292, rx: 78, ry: 48, angle: 4 },
  { cx: 1175, cy: 505, rx: 47, ry: 80, angle: -24 },
  { cx: 542, cy: 671, rx: 55, ry: 92, angle: 12 },
  { cx: 1161, cy: 882, rx: 82, ry: 52, angle: 38 },
];

export function HeroScope() {
  const [view, setView] = useState<string>('specimen');
  const reduced = useReducedMotion();

  return (
    <Tabs.Root value={view} onValueChange={setView} className="hero-viewer">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2.5 sm:px-4">
        <div className="flex items-center gap-2 text-xs font-medium text-foreground">
          <Scan size={16} className="text-primary" /> Field preview
        </div>
        <Tabs.List aria-label="Field preview layers" className="inline-flex items-center gap-1 rounded-md bg-muted p-1">
          {VIEWS.map(({ id, label, icon: Icon }) => (
            <Tabs.Trigger key={id} value={id} className="relative inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs text-muted-foreground transition-colors hover:text-white data-[state=active]:text-foreground">
              {view === id && (
                <motion.span
                  layoutId={reduced ? undefined : 'hero-preview-tab'}
                  className="absolute inset-0 rounded bg-secondary shadow-sm"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                />
              )}
              <Icon size={13} aria-hidden className="relative" /><span className="relative">{label}</span>
            </Tabs.Trigger>
          ))}
        </Tabs.List>
      </div>
      <div className="relative isolate aspect-[4/3] overflow-hidden bg-[#0b1207]">
        <img
          src="/microscopy-field.webp"
          alt="Synthetic fluorescence micrograph of irregular green cells"
          loading="lazy"
          width={1280}
          height={960}
          className={cn('absolute inset-0 size-full object-cover transition-[filter] duration-500', view === 'outline' && 'brightness-75 saturate-50')}
        />
        <div className="hero-viewfinder absolute inset-0 pointer-events-none" aria-hidden />
        <div className="hero-scan pointer-events-none absolute inset-x-0 top-0" aria-hidden />
        <motion.svg
          viewBox="0 0 1448 1086"
          initial={false}
          animate={{ opacity: view === 'outline' ? 1 : 0 }}
          className="pointer-events-none absolute inset-0 size-full"
          aria-hidden
        >
          {outlines.map(({ cx, cy, rx, ry, angle }) => (
            <ellipse key={cx} cx={cx} cy={cy} rx={rx} ry={ry} transform={`rotate(${angle} ${cx} ${cy})`}
              fill="rgb(207 249 155 / 0.12)" stroke="#dcffa9" strokeWidth="3" />
          ))}
        </motion.svg>
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/85 to-transparent px-3 pb-3 pt-10 sm:px-4">
          <span className="flex items-center gap-1.5 text-xs text-white/85"><Layers3 size={14} /> Synthetic sample</span>
          <Badge tone="lime" className="bg-background/90">Demo result</Badge>
        </div>
      </div>
      {VIEWS.map(({ id, description }) => (
        <Tabs.Content key={id} value={id} className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
          {description}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}
