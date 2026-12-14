import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Check, GitCompareArrows } from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/Feedback';
import { GlassCard } from '../components/ui/GlassCard';
import { chartTooltip } from '../features/analysis/SizeHistogram';
import { VersionDiff } from '../features/comparison/VersionDiff';
import { useAllRuns } from '../hooks/queries';
import { fmt } from '../lib/format';
import { cn } from '../lib/cn';
import { api } from '../services/api';
import { errorMessage } from '../services/errors';

const COLORS = ['#22d3ee', '#a78bfa', '#f472b6', '#fbbf24', '#34d399', '#60a5fa'];
const METRICS = [
  { key: 'objectCount', label: 'Candidate objects', d: 0 },
  { key: 'meanArea', label: 'Mean area (px²)', d: 0 },
  { key: 'meanPerimeter', label: 'Mean perimeter (px)', d: 1 },
  { key: 'meanCircularity', label: 'Mean circularity', d: 3 },
] as const;

export default function ComparePage() {
  const [params, setParams] = useSearchParams();
  const all = useAllRuns();
  const [selected, setSelected] = useState<number[]>(() => (params.get('runs') ?? '').split(',').map(Number).filter(Boolean));

  useEffect(() => {
    setParams(selected.length ? { runs: selected.join(',') } : {}, { replace: true });
  }, [selected, setParams]);

  const cmp = useQuery({
    queryKey: ['compare', selected],
    queryFn: () => api.compareRuns(selected),
    enabled: selected.length >= 2,
  });

  // two selected versions of the same experiment → show what changed between them
  const diffPair = (() => {
    for (const g of all.data ?? []) {
      const picked = g.runs.filter((r) => selected.includes(r.id)).sort((a, b) => a.version - b.version);
      if (picked.length >= 2) return { experiment: g.experiment, base: picked[0], target: picked[picked.length - 1] };
    }
    return null;
  })();

  const toggle = (id: number) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 6 ? s : [...s, id]));

  return (
    <div className="space-y-8">
      <div className="page-heading" data-tone="lilac">
        <p className="text-sm text-cyan-800/80">Side by side</p>
        <h1 className="mt-1 font-display text-3xl font-bold sm:text-4xl">Compare <span className="gradient-text">analyses</span></h1>
        <p className="mt-2 max-w-xl text-muted-foreground">Pick two or more analysis versions — from the same or different experiments — to compare their summary measurements.</p>
      </div>

      {all.isLoading ? (
        <Skeleton className="h-48 !rounded-3xl" />
      ) : all.isError ? (
        <ErrorState message={errorMessage(all.error)} onRetry={() => all.refetch()} />
      ) : !all.data?.length ? (
        <EmptyState icon={<GitCompareArrows className="h-8 w-8" />} title="Nothing to compare yet" description="Run at least one analysis and it will show up here." action={<Link to="/dashboard"><Button variant="primary">Go to dashboard</Button></Link>} />
      ) : (
        <GlassCard className="space-y-5 p-6" spotlight={false}>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Choose versions <span className="text-sm font-normal text-muted-foreground">({selected.length}/6)</span></h2>
            {selected.length > 0 && <button onClick={() => setSelected([])} className="text-sm text-muted-foreground hover:text-foreground">Clear</button>}
          </div>
          {all.data.map((g) => (
            <div key={g.experiment.id}>
              <p className="mb-2 text-sm font-medium text-foreground/85">{g.experiment.title}</p>
              <div className="flex flex-wrap gap-2">
                {g.runs.map((r) => {
                  const on = selected.includes(r.id);
                  return (
                    <button key={r.id} onClick={() => toggle(r.id)} aria-pressed={on} className={cn('flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm transition-all', on ? 'border-cyan-300/60 bg-cyan-400/15 text-foreground' : 'border-border bg-muted text-foreground/85 hover:border-border')}>
                      {on && <Check className="h-3.5 w-3.5 text-cyan-800" />}
                      v{r.version}
                      <Badge tone={r.kind === 'corrected' ? 'pink' : 'cyan'}>{r.kind}</Badge>
                      <span className="text-xs text-muted-foreground">{r.objectCount} obj</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </GlassCard>
      )}

      {selected.length === 1 && <p className="text-center text-sm text-muted-foreground">Select at least one more version to compare.</p>}

      {cmp.isLoading && selected.length >= 2 && <Skeleton className="h-80 !rounded-3xl" />}
      {cmp.data && selected.length >= 2 && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {METRICS.map((m) => (
              <GlassCard key={m.key} className="p-5" spotlight={false}>
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">{m.label}</h3>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={cmp.data.runs} margin={{ top: 6, right: 4, left: -18, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.06)" />
                      <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false} interval={0} tickFormatter={(v: string) => (v.length > 12 ? v.slice(-9) : v)} />
                      <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip {...chartTooltip} formatter={(v: number) => [fmt(v, m.d), m.label]} />
                      <Bar dataKey={m.key} radius={[8, 8, 0, 0]} animationDuration={900}>
                        {cmp.data.runs.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </GlassCard>
            ))}
          </div>

          {diffPair && (
            <GlassCard className="p-5 sm:p-6" spotlight={false}>
              <VersionDiff experiment={diffPair.experiment} base={diffPair.base} target={diffPair.target} />
            </GlassCard>
          )}

          <GlassCard className="overflow-x-auto p-5" spotlight={false}>
            <h3 className="mb-3 font-display text-lg font-semibold">Summary table</h3>
            <table className="w-full min-w-[560px] text-sm">
              <thead className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr><th className="py-2">Analysis</th><th>Objects</th><th>Mean area</th><th>Mean perimeter</th><th>Mean circularity</th></tr>
              </thead>
              <tbody>
                {cmp.data.runs.map((r, i) => (
                  <tr key={r.runId} className="border-t border-border">
                    <td className="py-2.5"><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />{r.label}</td>
                    <td className="tabular-nums">{r.objectCount}</td>
                    <td className="tabular-nums">{fmt(r.meanArea, 0)} px²</td>
                    <td className="tabular-nums">{fmt(r.meanPerimeter, 1)} px</td>
                    <td className="tabular-nums">{r.meanCircularity.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </GlassCard>
        </motion.div>
      )}
    </div>
  );
}
