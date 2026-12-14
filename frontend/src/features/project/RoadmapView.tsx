import { motion } from 'framer-motion';
import { Check, Flag } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { MILESTONES, PHASES } from '../../data/project';
import { cn } from '../../lib/cn';

function scheduleYear(now: Date) {
  // schedule runs Nov 10 → Jan 12
  return now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
}
const toDate = (md: string, year: number) => {
  const [m, d] = md.split('-').map(Number);
  return new Date(m === 1 ? year + 1 : year, m - 1, d);
};

export function RoadmapView({ now = new Date() }: { now?: Date }) {
  const year = scheduleYear(now);
  const start = toDate('11-10', year).getTime();
  const end = toDate('01-12', year).getTime();
  const pct = (t: number) => ((t - start) / (end - start)) * 100;
  const today = pct(now.getTime());
  const showToday = today >= 0 && today <= 100;
  const phaseNow = PHASES.find((p) => now >= toDate(p.start, year) && now <= new Date(toDate(p.end, year).getTime() + 86400000 * 6));
  const fmt = (md: string) => toDate(md, year).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  return (
    <div className="space-y-8">
      <div className="glass rounded-3xl p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg font-semibold">Project schedule</h3>
          {phaseNow && <Badge tone="cyan">Now: {phaseNow.label}</Badge>}
        </div>
        <div className="relative">
          <div className="mb-3 flex justify-between font-mono text-[10px] text-muted-foreground">
            {['11-10', '11-24', '12-08', '12-22', '01-05', '01-12'].map((d) => <span key={d}>{fmt(d)}</span>)}
          </div>
          <div className="relative space-y-3">
            {showToday && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="pointer-events-none absolute -top-2 bottom-0 z-10 w-px bg-amber-300" style={{ left: `${today}%` }}>
                <span className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-amber-300 px-2 py-0.5 text-[10px] font-bold text-ink-950">You are here</span>
              </motion.div>
            )}
            {PHASES.map((p, i) => {
              const l = pct(toDate(p.start, year).getTime());
              const w = pct(toDate(p.end, year).getTime()) - l;
              return (
                <div key={p.id} className="relative h-9 rounded-xl bg-muted">
                  <motion.div initial={{ width: 0 }} animate={{ width: `${w}%` }} transition={{ duration: 0.9, delay: i * 0.12 }} style={{ left: `${l}%` }} className={cn('absolute inset-y-0 flex items-center overflow-hidden rounded-xl bg-gradient-to-r px-3 text-xs font-semibold text-foreground shadow-lg', p.color)}>
                    <span className="truncate">{p.label}</span>
                  </motion.div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {MILESTONES.map((m, i) => {
          const t = toDate(m.date, year);
          const done = now > new Date(t.getTime() + 86400000);
          return (
            <motion.div key={m.date} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className={cn('flex gap-3 rounded-2xl border p-4', done ? 'border-emerald-300/20 bg-emerald-400/[0.05]' : 'border-border bg-muted')}>
              <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full', done ? 'bg-emerald-400/20 text-emerald-800' : 'bg-muted text-foreground/85')}>{done ? <Check className="h-4 w-4" /> : <Flag className="h-4 w-4" />}</span>
              <div className="min-w-0">
                <p className="font-display text-sm font-semibold text-foreground">{fmt(m.date)}</p>
                <p className="text-sm text-foreground/85">{m.label}</p>
                {m.frontend && <Badge tone="cyan" className="mt-1.5">Frontend ready ✓</Badge>}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
