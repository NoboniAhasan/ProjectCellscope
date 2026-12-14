import { motion } from 'framer-motion';
import { Timer } from 'lucide-react';
import { ACCENT_CLASSES, STAGES } from '../../lib/pipelineInfo';
import { cn } from '../../lib/cn';
import type { PipelineStageSummary } from '../../types';

export function TimingWaterfall({
  stages,
  total,
  active,
  onSelect,
}: {
  stages: PipelineStageSummary[];
  total: number;
  active: number;
  onSelect: (i: number) => void;
}) {
  const sum = stages.reduce((s, x) => s + x.ms, 0) || 1;
  let acc = 0;
  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-display text-lg font-semibold">
          <Timer className="h-5 w-5 text-cyan-800" /> Timing waterfall
        </h3>
        <span className="rounded-full bg-muted px-3 py-1 font-mono text-xs text-cyan-800">{total.toFixed(0)} ms total</span>
      </div>
      <ul className="space-y-1.5">
        {STAGES.map((s, i) => {
          const st = stages.find((x) => x.id === s.id);
          if (!st) return null;
          const left = (acc / sum) * 100;
          acc += st.ms;
          const width = Math.max(1.5, (st.ms / sum) * 100);
          const a = ACCENT_CLASSES[s.accent];
          return (
            <li key={s.id}>
              <button onClick={() => onSelect(i)} className={cn('grid w-full grid-cols-[7.5rem_1fr_3.5rem] items-center gap-3 rounded-lg px-2 py-1 text-left transition hover:bg-muted', i === active && 'bg-muted')}>
                <span className="truncate text-xs text-foreground/85">
                  <span className={cn('mr-1.5 font-mono', a.text)}>{s.num}</span>
                  {s.short}
                </span>
                <span className="relative h-3 rounded-full bg-muted">
                  <motion.span
                    className={cn('absolute inset-y-0 rounded-full bg-emerald-800/55', i === active && '')}
                    initial={{ width: 0 }}
                    animate={{ width: `${width}%`, left: `${left}%` }}
                    transition={{ duration: 0.7, delay: i * 0.04 }}
                  />
                </span>
                <span className="text-right font-mono text-[11px] tabular-nums text-muted-foreground">{st.ms.toFixed(1)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
