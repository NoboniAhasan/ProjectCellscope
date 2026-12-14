import { motion } from 'framer-motion';
import { Clock3, FlaskConical, Images, ScanSearch } from 'lucide-react';
import { CountUp } from '../../components/ui/CountUp';
import { GlassCard } from '../../components/ui/GlassCard';
import type { Experiment } from '../../types';

export function StatsRow({ experiments }: { experiments: Experiment[] }) {
  const stats = [
    { label: 'Experiments', value: experiments.length, icon: FlaskConical, surface: 'surface-sage' },
    { label: 'Images', value: experiments.reduce((s, e) => s + e.files.length, 0), icon: Images, surface: 'surface-lilac' },
    { label: 'Analysed', value: experiments.filter((e) => e.latestRunId).length, icon: ScanSearch, surface: 'surface-clay' },
    { label: 'Pending reviews', value: experiments.filter((e) => e.reviewStatus === 'pending').length, icon: Clock3, surface: 'surface-sand' },
  ];
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {stats.map((s, i) => (
        <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
          <GlassCard className={`flex h-full flex-col items-start gap-3 p-4 sm:p-5 ${s.surface}`} spotlight={false}>
            <s.icon className="size-5 text-primary" strokeWidth={1.65} />
            <div>
              <p className="text-3xl font-medium tabular-nums leading-none tracking-[-0.07em] sm:text-4xl"><CountUp value={s.value} /></p>
              <p className="mt-2 text-xs font-medium text-muted-foreground">{s.label}</p>
            </div>
          </GlassCard>
        </motion.div>
      ))}
    </div>
  );
}
