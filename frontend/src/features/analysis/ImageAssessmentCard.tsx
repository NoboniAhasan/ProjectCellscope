import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Loader2, ScanEye, Sparkles } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { MediaImage } from '../../components/ui/MediaImage';
import { Segmented } from '../../components/ui/Segmented';
import { computeQuantitativeAnalytics } from '../../lib/geometry';
import { api } from '../../services/api';
import { errorMessage } from '../../services/errors';
import type { AnalysisRun, CellMeasurement, ExperimentFile } from '../../types';
import { GuideAnswer } from '../assistant/GuideAnswer';

const QUALITY_TONE = {
  strong: 'cyan',
  moderate: 'amber',
  needs_review: 'pink',
} as const;

export function ImageAssessmentCard({
  run,
  file,
  objects,
  onAsk,
}: {
  run: AnalysisRun;
  file: ExperimentFile;
  objects: CellMeasurement[];
  onAsk: () => void;
}) {
  const [view, setView] = useState<'source' | 'outlines'>('source');
  const assessment = useQuery({
    queryKey: ['image-assessment', run.id],
    queryFn: () => api.imageAssessment(run.id),
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const fallbackQuant = useMemo(
    () => computeQuantitativeAnalytics(objects, file.width, file.height),
    [objects, file.width, file.height],
  );
  const quant = assessment.data?.analytics?.quantitative ?? fallbackQuant;
  const visual = assessment.data?.analytics?.visual;
  const totalShapes = Math.max(1, quant.shapeBreakdown.round + quant.shapeBreakdown.oval + quant.shapeBreakdown.irregular);

  return (
    <section className="overflow-hidden rounded-3xl border border-border bg-card" aria-label="Image assessment">
      <div className="md:grid md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <figure className="flex min-w-0 flex-col bg-[#202820] p-4 text-white sm:p-5">
          <div className="flex min-h-44 flex-1 items-center justify-center overflow-hidden rounded-xl bg-black/30">
            <MediaImage className="h-56 w-full object-contain" src={view === 'source' ? file.originalUrl : run.annotatedImageUrl} alt={view === 'source' ? 'Original microscopy field' : 'Saved candidate-cell outlines'} />
          </div>
          <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <span className="min-w-0 break-all text-xs text-white/85">{file.filename} · {file.width}×{file.height} px</span>
            {!run.isDemo && <Segmented id="assessment-image" size="sm" value={view} onChange={setView} options={[{ value: 'source', label: 'Original' }, { value: 'outlines', label: 'Outlines' }]} />}
          </figcaption>
        </figure>
        <div className="min-w-0 px-5 py-6 sm:p-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="rounded-xl bg-[#e5ecdf] p-2.5 text-[#405b41]"><ScanEye size={20} /></span>
              <div>
                <h2 className="font-display text-xl font-semibold tracking-tight">{run.isDemo ? 'Demo assessment' : 'AI image assessment'}</h2>
                <p className="text-xs text-muted-foreground">
                  {run.isDemo ? 'Simulated explanation' : `Visual interpretation (${assessment.data?.provider ?? 'AI'})`} · saved version {run.version}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {visual?.fieldDensity && <Badge tone="slate">density: {visual.fieldDensity}</Badge>}
              {visual?.segmentationQuality && (
                <Badge tone={QUALITY_TONE[visual.segmentationQuality] ?? 'slate'}>
                  fit: {visual.segmentationQuality.replace('_', ' ')}
                </Badge>
              )}
            </div>
          </div>
          {assessment.isPending ? (
            <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 size={16} className="animate-spin" /> Examining the image and candidate outlines…</p>
          ) : assessment.isError ? (
            <div role="alert" className="space-y-2 text-sm"><p>{errorMessage(assessment.error)}</p><button className="font-semibold underline underline-offset-4" onClick={() => assessment.refetch()}>Retry assessment</button></div>
          ) : (
            <>
              <GuideAnswer text={assessment.data.answer} />
              <button className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-muted px-3.5 py-2 text-xs font-semibold hover:bg-accent" onClick={onAsk}>Ask the Guide <ArrowUpRight size={14} /></button>
            </>
          )}
        </div>
      </div>

      {/* Expanded AI & quantitative analytical data based on the image */}
      <div className="border-t border-border bg-muted/35 px-5 py-5 sm:px-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-cyan-800" /> Analytical breakdown from image &amp; candidate outlines
          </h3>
          {quant.imageQualityScore > 0 && (
            <span className="text-xs font-medium text-muted-foreground">Image signal score: <strong className="text-foreground">{quant.imageQualityScore}/100</strong></span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <MetricMini label="Field coverage" value={`${quant.coveragePercent.toFixed(2)}%`} sub={`${quant.objectCount} candidates`} />
          <MetricMini label="Spatial density" value={`${quant.densityPer100kPx.toFixed(1)}`} sub="per 100k px²" />
          <MetricMini label="Area spread (px²)" value={`${quant.areaStats.median.toFixed(0)} med`} sub={`${quant.areaStats.min.toFixed(0)}–${quant.areaStats.max.toFixed(0)} · σ ${quant.areaStats.stdDev.toFixed(0)}`} />
          <MetricMini
            label="Shape profile"
            value={`${quant.shapeBreakdown.round} round`}
            sub={`${quant.shapeBreakdown.oval} oval · ${quant.shapeBreakdown.irregular} irregular`}
          />
        </div>

        <div className="mt-3 flex h-2 w-full overflow-hidden rounded-full bg-muted" title="Shape circularity distribution: Round (≥0.80), Oval (0.55–0.79), Irregular (<0.55)">
          <div className="bg-emerald-600 transition-all" style={{ width: `${(quant.shapeBreakdown.round / totalShapes) * 100}%` }} />
          <div className="bg-amber-500 transition-all" style={{ width: `${(quant.shapeBreakdown.oval / totalShapes) * 100}%` }} />
          <div className="bg-rose-500 transition-all" style={{ width: `${(quant.shapeBreakdown.irregular / totalShapes) * 100}%` }} />
        </div>

        {quant.imageMetrics.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {quant.imageMetrics.map((m) => (
              <span key={m.key} className="rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] text-muted-foreground" title={m.detail}>
                {m.label}: <strong className="text-foreground">{m.value}/100</strong> ({m.detail})
              </span>
            ))}
          </div>
        )}

        {visual && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visual.morphologyProfile && <InsightBox title="Morphology profile" text={visual.morphologyProfile} />}
            {visual.backgroundAndLighting && <InsightBox title="Background & lighting" text={visual.backgroundAndLighting} />}
            {visual.clusteringAndBoundaries && <InsightBox title="Clustering & boundaries" text={visual.clusteringAndBoundaries} />}
            {visual.artifactsDetected && visual.artifactsDetected.length > 0 && (
              <InsightBox title="Artifacts noticed" text={visual.artifactsDetected.join(', ')} />
            )}
            {visual.recommendedActions && visual.recommendedActions.length > 0 && (
              <div className="rounded-xl border border-border bg-card p-3 sm:col-span-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Recommended next checks</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-foreground/85">
                  {visual.recommendedActions.map((a, i) => <li key={i}>{a}</li>)}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function MetricMini({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-xl border border-border bg-card px-3.5 py-2.5">
      <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-display text-base font-semibold tabular-nums text-foreground">{value}</p>
      <p className="text-[11px] text-muted-foreground">{sub}</p>
    </div>
  );
}

function InsightBox({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
      <p className="mt-1 text-xs leading-relaxed text-foreground/85">{text}</p>
    </div>
  );
}
