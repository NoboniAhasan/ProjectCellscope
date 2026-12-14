import { MediaImage } from '../../components/ui/MediaImage';
import { useMemo, useState } from 'react';
import { GitBranch } from 'lucide-react';
import { ContourOverlay, type OverlayItem } from '../../components/ui/ContourOverlay';
import { Curtain } from '../../components/ui/Curtain';
import { Segmented } from '../../components/ui/Segmented';
import { Badge } from '../../components/ui/Badge';
import { Skeleton } from '../../components/ui/Feedback';
import { useMeasurements } from '../../hooks/queries';
import type { AnalysisRun, CellMeasurement, Experiment } from '../../types';

export function diffRuns(base: CellMeasurement[], target: CellMeasurement[]) {
  const baseIds = new Set(base.map((m) => m.id));
  const targetIds = new Set(target.map((m) => m.id));
  return {
    removed: base.filter((m) => !targetIds.has(m.id)),
    added: target.filter((m) => !baseIds.has(m.id)),
    unchanged: target.filter((m) => baseIds.has(m.id)),
  };
}

const item = (m: CellMeasurement, stroke: string, extra: Partial<OverlayItem> = {}): OverlayItem => ({ id: m.id, contour: m.contour, stroke, ...extra });

/** What did a correction change? Removed / added / unchanged objects between two versions of one experiment. */
export function VersionDiff({ experiment, base, target }: { experiment: Experiment; base: AnalysisRun; target: AnalysisRun }) {
  const [mode, setMode] = useState<'curtain' | 'overlay'>('overlay');
  const a = useMeasurements(base.id);
  const b = useMeasurements(target.id);
  const file = experiment.files.find((f) => f.id === target.fileId);
  const d = useMemo(() => (a.data && b.data ? diffRuns(a.data, b.data) : null), [a.data, b.data]);

  if (!a.data || !b.data || !d || !file) return <Skeleton className="h-80 !rounded-3xl" />;
  const W = file.width;
  const H = file.height;
  const img = <MediaImage src={file.originalUrl} alt="" draggable={false} className="absolute inset-0 h-full w-full object-contain" />;

  const overlay = (
    <div className="relative h-full w-full">
      {img}
      <ContourOverlay
        width={W}
        height={H}
        items={[
          ...d.unchanged.map((m) => item(m, 'rgba(255,255,255,0.55)')),
          ...d.removed.map((m) => item(m, '#fb7185', { dash: '6 4', fill: 'rgba(251,113,133,0.18)' })),
          ...d.added.map((m) => item(m, '#a3e635', { fill: 'rgba(163,230,53,0.18)' })),
        ]}
        strokeWidth={2}
      />
    </div>
  );
  const side = (ms: CellMeasurement[]) => (
    <div className="relative h-full w-full">
      {img}
      <ContourOverlay width={W} height={H} items={ms.map((m) => item(m, m.source === 'added' ? '#a3e635' : '#ff4d6d'))} />
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 font-display text-lg font-semibold">
          <GitBranch className="h-5 w-5 text-pink-800" /> Version diff · v{base.version} → v{target.version}
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="red">{d.removed.length} removed</Badge>
          <Badge tone="lime">{d.added.length} added</Badge>
          <Badge tone="slate">{d.unchanged.length} unchanged</Badge>
          <Segmented id="diffmode" size="sm" value={mode} onChange={setMode} options={[{ value: 'overlay', label: 'Overlay diff' }, { value: 'curtain', label: 'Reveal slider' }]} />
        </div>
      </div>
      {mode === 'overlay' ? (
        <div className="relative w-full overflow-hidden rounded-2xl border border-border bg-ink-950" style={{ aspectRatio: String(W / H) }}>
          {overlay}
        </div>
      ) : (
        <Curtain aspect={W / H} leftLabel={`v${base.version}`} rightLabel={`v${target.version}`} left={side(a.data)} right={side(b.data)} />
      )}
      {mode === 'overlay' && (
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
          <span><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-muted" />unchanged</span>
          <span><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-rose-400" />removed in v{target.version} (dashed)</span>
          <span><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-lime-400" />added in v{target.version}</span>
        </p>
      )}
      {target.changeNote && <p className="text-sm text-muted-foreground">Change note: {target.changeNote}</p>}
    </div>
  );
}
