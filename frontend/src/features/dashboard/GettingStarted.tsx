import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/cn';
import type { AnalysisRun, Experiment } from '../../types';

export const FLAG_EXPORTED = 'cs_exported';
export const FLAG_LAB = 'cs_lab_visited';

export function GettingStarted({ experiments, runs }: { experiments: Experiment[]; runs: AnalysisRun[] }) {
  const first = experiments[0];
  const analysed = experiments.find((e) => e.latestRunId);
  const corrected = runs.find((r) => r.kind === 'corrected');
  const steps = [
    { label: 'Create an experiment', done: experiments.length > 0, to: '/experiments?new=1' },
    { label: 'Upload a microscopy image', done: experiments.some((e) => e.files.length > 0), to: first ? `/experiments/${first.id}` : '/experiments' },
    { label: 'Run the analysis pipeline', done: !!analysed, to: first ? `/experiments/${first.id}` : '/experiments' },
    { label: 'Explore the Pipeline Lab', done: !!localStorage.getItem(FLAG_LAB), to: '/lab' },
    { label: 'Correct a detection', done: !!corrected, to: analysed ? `/experiments/${analysed.id}/runs/${analysed.latestRunId}` : '/experiments' },
    { label: 'Send a version for review', done: experiments.some((e) => !!e.reviewStatus), to: analysed ? `/experiments/${analysed.id}/runs/${analysed.latestRunId}` : '/experiments' },
    { label: 'Export a report', done: !!localStorage.getItem(FLAG_EXPORTED), to: '/reports' },
  ];
  const done = steps.filter((s) => s.done).length;
  const next = steps.findIndex((s) => !s.done);
  const R = 34;
  const C = 2 * Math.PI * R;

  return (
    <div>
      <div className="mb-5 flex items-center gap-5">
        <div className="relative h-20 w-20 shrink-0">
          <svg viewBox="0 0 80 80" className="-rotate-90">
            <circle cx="40" cy="40" r={R} fill="none" stroke="hsl(var(--border))" strokeWidth="7" />
            <motion.circle cx="40" cy="40" r={R} fill="none" stroke="url(#gs)" strokeWidth="7" strokeLinecap="round" strokeDasharray={C} initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - done / steps.length) }} transition={{ duration: 1, ease: 'easeOut' }} />
            <defs>
              <linearGradient id="gs" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#7c6fff" />
                <stop offset="1" stopColor="#f2b84b" />
              </linearGradient>
            </defs>
          </svg>
          <span className="absolute inset-0 flex items-center justify-center font-display text-lg font-bold text-foreground">{done}/{steps.length}</span>
        </div>
        <div>
          <h3 className="font-display text-xl font-semibold">Getting started</h3>
          <p className="text-sm text-muted-foreground">{done === steps.length ? 'You have completed the full workflow — nicely done.' : 'Complete the full CellScope workflow, step by step.'}</p>
        </div>
      </div>
      <ul className="space-y-1.5">
        {steps.map((s, i) => (
          <li key={s.label}>
            <Link to={s.to} className={cn('group flex items-center gap-3 rounded-lg border px-3.5 py-2.5 text-sm transition-all', s.done ? 'border-emerald-300/15 bg-emerald-400/[0.04] text-foreground/85' : i === next ? 'border-primary/35 bg-primary/10 text-foreground' : 'border-border bg-muted text-muted-foreground hover:border-border')}>
              <span className={cn('flex h-5 w-5 items-center justify-center rounded-full border text-[10px]', s.done ? 'border-emerald-300/60 bg-emerald-400/20 text-emerald-800' : 'border-border')}>
                {s.done ? <Check className="h-3 w-3" /> : i + 1}
              </span>
              <span className={cn(s.done && 'line-through decoration-white/20')}>{s.label}</span>
              {i === next && <span className="ml-auto flex items-center gap-1 text-xs text-primary">Next <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" /></span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
