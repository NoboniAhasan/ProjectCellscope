import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, ClipboardCopy, Columns2, Loader2, Pause, Play, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../../components/ui/Button';
import { ContourOverlay } from '../../components/ui/ContourOverlay';
import { Curtain } from '../../components/ui/Curtain';
import { GlassCard } from '../../components/ui/GlassCard';
import { Segmented } from '../../components/ui/Segmented';
import { Badge } from '../../components/ui/Badge';
import { PRESETS, PRESET_LIST, defaultParameters } from '../../lib/presets';
import { STAGES } from '../../lib/pipelineInfo';
import { cn } from '../../lib/cn';
import { summarizePipeline, type PipelineMeta, type PipelineResult } from '../../lib/imaging/pipeline';
import { renderView, STAGE_VIEWS } from '../../lib/imaging/pipelineRender';
import type { AnalysisParameters, PipelineStageId, PresetId } from '../../types';
import { ObjectFunnel } from './ObjectFunnel';
import { PipelineRail } from './PipelineRail';
import { StageCanvas } from './StageCanvas';
import { StageDetails } from './StageDetails';
import { TimingWaterfall } from './TimingWaterfall';
import { usePipeline } from './usePipeline';

function Brackets() {
  const c = 'absolute h-6 w-6 border-cyan-300/80';
  return (
    <>
      <span className={`${c} left-3 top-3 border-l-2 border-t-2`} />
      <span className={`${c} right-3 top-3 border-r-2 border-t-2`} />
      <span className={`${c} bottom-3 left-3 border-b-2 border-l-2`} />
      <span className={`${c} bottom-3 right-3 border-b-2 border-r-2`} />
    </>
  );
}

export function PipelineLab({
  imageUrl,
  meta,
  initialParams,
  actions,
  onParamsChange,
}: {
  imageUrl?: string;
  meta?: PipelineMeta;
  initialParams: AnalysisParameters;
  actions?: ReactNode;
  onParamsChange?: (p: AnalysisParameters) => void;
}) {
  const [params, setParams] = useState(initialParams);
  const [idx, setIdx] = useState(0);
  const [views, setViews] = useState<Partial<Record<PipelineStageId, string>>>({});
  const [compare, setCompare] = useState(false);
  const [playing, setPlaying] = useState(false);
  const { result, busy, error } = usePipeline(imageUrl, params, meta);

  const update = (p: AnalysisParameters) => {
    setParams(p);
    onParamsChange?.(p);
  };

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setIdx((i) => {
        if (i >= STAGES.length - 1) {
          setPlaying(false);
          return i;
        }
        return i + 1;
      });
    }, 2100);
    return () => clearInterval(t);
  }, [playing]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') setIdx((i) => Math.min(STAGES.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setIdx((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const info = STAGES[idx];
  const stageViews = STAGE_VIEWS[info.id];
  const viewId = views[info.id] ?? stageViews[0].id;
  const prev = idx > 0 ? STAGES[idx - 1] : null;

  const current = useMemo(() => (result ? renderView(result, info.id, viewId) : null), [result, info.id, viewId]);
  const previous = useMemo(
    () => (result && prev ? renderView(result, prev.id, views[prev.id] ?? STAGE_VIEWS[prev.id][0].id) : null),
    [result, prev, views],
  );
  const aspect = result ? result.origW / result.origH : 4 / 3;

  const pane = (id: PipelineStageId, view: ReturnType<typeof renderView> | null, r: PipelineResult | null) => (
    <>
      <StageCanvas view={view} />
      {id === 'measurements' && r && (
        <ContourOverlay
          width={r.origW}
          height={r.origH}
          showLabels={r.kept.length <= 140}
          items={r.kept.map((k, i) => ({ id: k.label, contour: k.contour, label: i + 1, cx: k.centroid.x, cy: k.centroid.y, fill: 'rgba(255,77,109,0.10)' }))}
        />
      )}
      {(id === 'input' || id === 'validation') && <Brackets />}
    </>
  );

  const copyReport = () => {
    if (!result) return;
    const report = { parameters: params, pipeline: summarizePipeline(result) };
    navigator.clipboard?.writeText(JSON.stringify(report, null, 2));
    toast.success('Pipeline report copied as JSON');
  };

  const setPreset = (p: PresetId) => update(defaultParameters(p));

  return (
    <div className="space-y-6">
      <PipelineRail
        active={idx}
        onSelect={(i) => {
          setPlaying(false);
          setIdx(i);
        }}
        stages={result?.stages}
        playing={playing}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <GlassCard className="space-y-4 p-4 sm:p-5" spotlight={false}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant={playing ? 'primary' : 'glass'} icon={playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />} onClick={() => { if (!playing && idx >= STAGES.length - 1) setIdx(0); setPlaying((v) => !v); }}>
                {playing ? 'Pause' : 'Play pipeline'}
              </Button>
              <Button size="sm" variant="ghost" aria-label="Previous step" disabled={idx === 0} onClick={() => { setPlaying(false); setIdx(idx - 1); }} icon={<ArrowLeft className="h-4 w-4" />} />
              <Button size="sm" variant="ghost" aria-label="Next step" disabled={idx === STAGES.length - 1} onClick={() => { setPlaying(false); setIdx(idx + 1); }} icon={<ArrowRight className="h-4 w-4" />} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {stageViews.length > 1 && (
                <Segmented id="views" size="sm" value={viewId} onChange={(v) => setViews((s) => ({ ...s, [info.id]: v }))} options={stageViews.map((v) => ({ value: v.id, label: v.label }))} />
              )}
              <Button size="sm" variant={compare ? 'primary' : 'glass'} disabled={!prev} icon={<Columns2 className="h-3.5 w-3.5" />} onClick={() => setCompare((v) => !v)}>
                Compare with step {prev?.num ?? '—'}
              </Button>
            </div>
          </div>

          <div className="relative">
            {result && current ? (
              compare && prev && previous ? (
                <Curtain aspect={aspect} left={<div className="relative h-full w-full">{pane(prev.id, previous, result)}</div>} right={<div className="relative h-full w-full">{pane(info.id, current, result)}</div>} leftLabel={`${prev.num} ${prev.short}`} rightLabel={`${info.num} ${info.short}`} />
              ) : (
                <div className="relative w-full overflow-hidden rounded-2xl border border-border bg-ink-950" style={{ aspectRatio: String(aspect) }}>
                  <motion.div key={`${info.id}-${viewId}`} initial={{ opacity: 0, scale: 1.015 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.45 }} className="absolute inset-0">
                    {pane(info.id, current, result)}
                  </motion.div>
                  <span className="image-label pointer-events-none absolute left-3 top-3 px-3 py-1 text-xs font-medium">
                    <span className="mr-1.5 font-mono text-white/75">{info.num}</span>
                    {stageViews.find((v) => v.id === viewId)?.label ?? info.short}
                  </span>
                </div>
              )
            ) : error ? (
              <div className="flex min-h-[18rem] items-center justify-center rounded-2xl border border-rose-400/30 bg-rose-500/10 p-6 text-center text-sm text-rose-800">{error}</div>
            ) : (
              <div className="skeleton w-full !rounded-2xl" style={{ aspectRatio: String(aspect) }} />
            )}
            {busy && (
              <span className="glass-pill absolute bottom-3 right-3 flex items-center gap-2 px-3 py-1.5 text-xs text-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-800" /> Re-running pipeline…
              </span>
            )}
          </div>

          {result && (
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="lime">{result.kept.length} candidate cells</Badge>
              <Badge tone="cyan">threshold {result.threshold}</Badge>
              <Badge tone="violet">{result.w}×{result.h} analysed · {(result.scale * 100).toFixed(0)}%</Badge>
              <Badge tone="slate">{result.totalMs.toFixed(0)} ms</Badge>
              <div className="ml-auto flex flex-wrap gap-2">
                <Segmented id="preset" size="sm" value={params.preset} onChange={setPreset} options={PRESET_LIST.map((p) => ({ value: p.id, label: p.name }))} />
                <Button size="sm" variant="ghost" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => update(initialParams)}>Reset</Button>
                <Button size="sm" variant="ghost" icon={<ClipboardCopy className="h-3.5 w-3.5" />} onClick={copyReport}>Copy report</Button>
              </div>
            </div>
          )}
          {actions && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">{actions}</div>}
        </GlassCard>

        <GlassCard className="p-5 sm:p-6" spotlight={false}>
          {result ? (
            <StageDetails stageIdx={idx} result={result} params={params} onParams={update} />
          ) : (
            <div className="space-y-3">
              <div className="skeleton h-8 w-2/3" />
              <div className="skeleton h-24" />
              <div className="skeleton h-40" />
            </div>
          )}
        </GlassCard>
      </div>

      {result && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <GlassCard className="p-5 sm:p-6" spotlight={false}>
            <TimingWaterfall stages={result.stages} total={result.totalMs} active={idx} onSelect={(i) => { setPlaying(false); setIdx(i); }} />
          </GlassCard>
          <GlassCard className="p-5 sm:p-6" spotlight={false}>
            <ObjectFunnel r={result} />
          </GlassCard>
        </div>
      )}
      <p className={cn('text-center text-xs text-muted-foreground')}>
        Browser preview of the nine processing stages. Preset “{PRESETS[params.preset].name}”. Tip: use ← → to move between steps.
      </p>
    </div>
  );
}
