import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { cn } from '../../lib/cn';

/** 01 Upload → 02 Analyse → 03 Measure → 04 Correct → 05 Manage (from the proposal's workflow diagram). */
export function WorkflowRail({ done }: { done: boolean[] }) {
  const steps = ['Upload', 'Analyse', 'Measure', 'Correct', 'Manage'];
  const current = done.findIndex((d) => !d);
  return (
    <div className="grid grid-cols-5 gap-2 sm:gap-3">
      {steps.map((s, i) => (
        <motion.div key={s} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} className={cn('relative rounded-2xl border px-2.5 py-3 text-center transition-all sm:px-4', done[i] ? 'border-emerald-300/30 bg-emerald-400/[0.07]' : i === current ? 'border-cyan-300/50 bg-cyan-400/10' : 'border-border bg-muted')}>
          <span className="font-mono text-[10px] text-muted-foreground">0{i + 1}</span>
          <p className={cn('flex items-center justify-center gap-1 font-display text-sm font-semibold sm:text-base', done[i] ? 'text-emerald-800' : i === current ? 'text-foreground' : 'text-muted-foreground')}>
            {done[i] && <Check className="h-3.5 w-3.5" />}
            {s}
          </p>
          {i < steps.length - 1 && <span className={cn('absolute -right-2.5 top-1/2 hidden h-px w-2 sm:block', done[i] ? 'bg-emerald-300/60' : 'bg-muted')} />}
        </motion.div>
      ))}
    </div>
  );
}
