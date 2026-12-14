import { useRef } from 'react';
import { ImagePlus } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '../../lib/cn';
import type { SampleKind } from '../../lib/imaging/sampleImage';

export const SAMPLES: Array<{ id: SampleKind; label: string; note: string; seed: number }> = [
  { id: 'touching', label: 'Touching nuclei', note: 'shows watershed splitting', seed: 77 },
  { id: 'fluorescence', label: 'Fluorescence nuclei', note: 'bright on dark', seed: 11 },
  { id: 'stained', label: 'Stained cells', note: 'dark on bright', seed: 29 },
  { id: 'lowcontrast', label: 'Low contrast', note: 'faint & noisy', seed: 47 },
];

export function SampleSwitcher({
  value,
  onSample,
  onFile,
}: {
  value: SampleKind | 'upload';
  onSample: (k: SampleKind) => void;
  onFile: (f: File) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-wrap gap-2">
      {SAMPLES.map((s) => (
        <button
          key={s.id}
          onClick={() => onSample(s.id)}
          aria-pressed={value === s.id}
          className={cn('relative rounded-2xl border px-4 py-2.5 text-left transition-all', value === s.id ? 'border-cyan-300/60 bg-cyan-400/10' : 'border-border bg-muted hover:border-border')}
        >
          {value === s.id && <motion.span layoutId="sample-dot" className="absolute right-3 top-3 h-2 w-2 rounded-full bg-cyan-300" />}
          <span className="block text-sm font-medium text-foreground">{s.label}</span>
          <span className="text-[11px] text-muted-foreground">{s.note}</span>
        </button>
      ))}
      <button
        onClick={() => input.current?.click()}
        aria-pressed={value === 'upload'}
        className={cn('flex items-center gap-2 rounded-2xl border border-dashed px-4 py-2.5 text-sm transition', value === 'upload' ? 'border-cyan-300/60 bg-cyan-400/10 text-foreground' : 'border-border text-foreground/85 hover:border-border hover:text-foreground')}
      >
        <ImagePlus className="h-4 w-4 text-cyan-800" /> Upload your own
      </button>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg"
        className="hidden"
        data-testid="lab-file"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = '';
        }}
      />
    </div>
  );
}
