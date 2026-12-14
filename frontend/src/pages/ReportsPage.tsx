import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Download, FileImage, FileSpreadsheet, FileText, Table2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, DemoBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/Feedback';
import { GlassCard } from '../components/ui/GlassCard';
import { FLAG_EXPORTED } from '../features/dashboard/GettingStarted';
import { useAllRuns } from '../hooks/queries';
import { downloadBlob } from '../lib/export';
import { formatDateTime } from '../lib/format';
import { api } from '../services/api';
import { errorMessage } from '../services/errors';

export default function ReportsPage() {
  const q = useAllRuns();
  const [busy, setBusy] = useState<string | null>(null);

  const doExport = async (runId: number, kind: 'csv' | 'png' | 'pdf', base: string) => {
    setBusy(`${runId}-${kind}`);
    try {
      if (kind === 'csv') downloadBlob(await api.exportCsv(runId), `${base}.csv`);
      if (kind === 'png') downloadBlob(await api.exportAnnotatedImage(runId), `${base}_annotated.png`);
      if (kind === 'pdf') downloadBlob(await api.exportPdf(runId), `${base}_report.pdf`);
      localStorage.setItem(FLAG_EXPORTED, '1');
      toast.success('Export ready');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const summary = useMutation({
    mutationFn: async () => {
      const ids = (q.data ?? []).flatMap((g) => g.runs.map((r) => r.id));
      const c = await api.compareRuns(ids);
      const rows = ['# CellScope summary of all analyses (areas in px²; candidate cells)', 'run_id,label,objects,mean_area_px2,mean_perimeter_px,mean_circularity'];
      c.runs.forEach((r) => rows.push([r.runId, `"${r.label.replace(/"/g, '""')}"`, r.objectCount, r.meanArea.toFixed(2), r.meanPerimeter.toFixed(2), r.meanCircularity.toFixed(4)].join(',')));
      downloadBlob(new Blob([rows.join('\n')], { type: 'text/csv' }), 'cellscope_summary.csv');
      localStorage.setItem(FLAG_EXPORTED, '1');
    },
    onSuccess: () => toast.success('Summary CSV downloaded'),
    onError: (e) => toast.error(errorMessage(e)),
  });

  const total = (q.data ?? []).reduce((s, g) => s + g.runs.length, 0);

  return (
    <div className="space-y-8">
      <div className="page-heading flex flex-wrap items-end justify-between gap-4" data-tone="sand">
        <div>
          <p className="text-sm text-cyan-800/80">Exports</p>
          <h1 className="mt-1 font-display text-3xl font-bold sm:text-4xl">Reports &amp; <span className="gradient-text">downloads</span></h1>
          <p className="mt-2 max-w-xl text-muted-foreground">Every saved version can be exported as a measurement table, an annotated image or a PDF report.</p>
        </div>
        <Button variant="primary" icon={<Table2 className="h-4 w-4" />} disabled={!total} loading={summary.isPending} onClick={() => summary.mutate()}>Summary CSV (all runs)</Button>
      </div>

      {q.isLoading ? (
        <Skeleton className="h-64 !rounded-3xl" />
      ) : q.isError ? (
        <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />
      ) : !total ? (
        <EmptyState icon={<FileText className="h-8 w-8" />} title="No analyses to export yet" description="Run an analysis and its exports will appear here." action={<Link to="/experiments"><Button variant="primary">Go to experiments</Button></Link>} />
      ) : (
        <div className="space-y-6">
          {q.data!.map((g, gi) => (
            <motion.div key={g.experiment.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: gi * 0.06 }}>
              <GlassCard className="overflow-hidden" spotlight={false}>
                <div className="flex items-center justify-between border-b border-border px-6 py-4">
                  <Link to={`/experiments/${g.experiment.id}`} className="font-display text-lg font-semibold hover:text-cyan-800">{g.experiment.title}</Link>
                  <Badge tone="slate">{g.runs.length} version{g.runs.length > 1 ? 's' : ''}</Badge>
                </div>
                <ul className="divide-y divide-border">
                  {[...g.runs].reverse().map((r) => {
                    const base = `${g.experiment.title.replace(/\W+/g, '_').slice(0, 30)}_v${r.version}`;
                    return (
                      <li key={r.id} className="flex flex-wrap items-center gap-4 px-6 py-3.5">
                        <div className="min-w-[12rem] flex-1">
                          <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                            <span className="font-display text-base">v{r.version}</span>
                            <Badge tone={r.kind === 'corrected' ? 'pink' : 'cyan'}>{r.kind}</Badge>
                            {r.isDemo && <DemoBadge />}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">{r.objectCount} candidate objects · {formatDateTime(r.createdAt)}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" icon={<FileSpreadsheet className="h-3.5 w-3.5" />} loading={busy === `${r.id}-csv`} onClick={() => doExport(r.id, 'csv', base)}>CSV</Button>
                          <Button size="sm" icon={<FileImage className="h-3.5 w-3.5" />} loading={busy === `${r.id}-png`} onClick={() => doExport(r.id, 'png', base)}>Image</Button>
                          <Button size="sm" icon={<FileText className="h-3.5 w-3.5" />} loading={busy === `${r.id}-pdf`} onClick={() => doExport(r.id, 'pdf', base)}>PDF</Button>
                          <Link to={`/experiments/${g.experiment.id}/runs/${r.id}`}><Button size="sm" variant="ghost" icon={<Download className="h-3.5 w-3.5 rotate-[-90deg]" />}>Open</Button></Link>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </GlassCard>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
