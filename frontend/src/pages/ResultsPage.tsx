import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Bot,
  Download,
  Eye,
  FileImage,
  FileSpreadsheet,
  FileText,
  GitCompareArrows,
  Hash,
  Layers,
  Pencil,
  Send,
  Workflow,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge, DemoBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { CountUp } from '../components/ui/CountUp';
import { AccessDenied, EmptyState, ErrorState, FullSpinner } from '../components/ui/Feedback';
import { GlassCard } from '../components/ui/GlassCard';
import { Modal } from '../components/ui/Modal';
import { Segmented } from '../components/ui/Segmented';
import { TextArea } from '../components/ui/Field';
import { ExplorerScatter } from '../features/analysis/ExplorerScatter';
import { MeasurementsTable } from '../features/analysis/MeasurementsTable';
import { MethodsCard } from '../features/analysis/MethodsCard';
import { ObjectInspector } from '../features/analysis/ObjectInspector';
import { OriginalVsSegmented } from '../features/analysis/OriginalVsSegmented';
import { PipelineStrip } from '../features/analysis/PipelineStrip';
import { QualityWarnings } from '../features/analysis/QualityWarnings';
import { RunHistory } from '../features/analysis/RunHistory';
import { SizeHistogram } from '../features/analysis/SizeHistogram';
import { SuspectsPanel } from '../features/analysis/SuspectsPanel';
import { ImageAssessmentCard } from '../features/analysis/ImageAssessmentCard';
import { AssistantPanel } from '../features/assistant/AssistantPanel';
import { FLAG_EXPORTED } from '../features/dashboard/GettingStarted';
import { EditToolbar, type Tool } from '../features/image-editor/EditToolbar';
import { ImageCanvas } from '../features/image-editor/ImageCanvas';
import { SendForReviewModal } from '../features/reviews/SendForReviewModal';
import { useAuth } from '../hooks/useAuth';
import { useEditSession } from '../hooks/useEditSession';
import { useExperiment, useMeasurements, useQuality, useRun, useRuns } from '../hooks/queries';
import { assessObjects } from '../lib/confidence';
import { buildColorScale, COLOR_MODES, type ColorMode } from '../lib/colorBy';
import { downloadBlob } from '../lib/export';
import { ellipseContour, summarize } from '../lib/geometry';
import { fmt } from '../lib/format';
import { PRESETS, POLARITY_LABEL } from '../lib/presets';
import { cn } from '../lib/cn';
import { api } from '../services/api';
import { errorMessage, isForbidden } from '../services/errors';
import type { AnalysisRun, CellMeasurement, Experiment, ExperimentFile, QualityWarning } from '../types';

export default function ResultsPage() {
  const params = useParams();
  const expId = Number(params.id);
  const runId = Number(params.runId);
  const runQ = useRun(runId);
  const expQ = useExperiment(expId);
  const msQ = useMeasurements(runId);
  const qualQ = useQuality(runId);
  const runsQ = useRuns(expId);

  const err = runQ.error ?? expQ.error ?? msQ.error;
  if (err) {
    if (isForbidden(err)) return <AccessDenied message={errorMessage(err)} />;
    return (
      <ErrorState
        message={errorMessage(err)}
        onRetry={() => {
          runQ.refetch();
          expQ.refetch();
          msQ.refetch();
        }}
      />
    );
  }
  if (!runQ.data || !expQ.data || !msQ.data) return <FullSpinner label="Loading results…" />;
  const file = expQ.data.files.find((f) => f.id === runQ.data!.fileId);
  if (!file) return <EmptyState icon={<FileImage className="h-8 w-8" />} title="Image not found" description="The image for this analysis is no longer available." />;

  return (
    <ResultsView
      key={runId}
      run={runQ.data}
      experiment={expQ.data}
      file={file}
      measurements={msQ.data}
      warnings={qualQ.data ?? []}
      runs={runsQ.data ?? []}
    />
  );
}

function ResultsView({
  run,
  experiment,
  file,
  measurements,
  warnings,
  runs,
}: {
  run: AnalysisRun;
  experiment: Experiment;
  file: ExperimentFile;
  measurements: CellMeasurement[];
  warnings: QualityWarning[];
  runs: AnalysisRun[];
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const isOwner = user?.role === 'researcher';

  const session = useEditSession(measurements, run.id);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [tool, setTool] = useState<Tool>('select');
  const [showOutlines, setShowOutlines] = useState(true);
  const [showMask, setShowMask] = useState(false);
  const [showLabels, setShowLabels] = useState(false);
  const [viewMode, setViewMode] = useState<'interactive' | 'compare'>('interactive');
  const [colorMode, setColorMode] = useState<ColorMode>('default');
  const [fitSignal, setFitSignal] = useState(0);
  const [minFilter, setMinFilter] = useState(0);
  const [assistant, setAssistant] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [note, setNote] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [chartSource, setChartSource] = useState<'current' | 'ai'>('current');

  const aiChild = runs.find((r) => r.parentRunId === run.id && r.kind === 'ai-assisted');
  const aiMsQ = useMeasurements(aiChild?.id ?? NaN);
  const showingAiBranch = chartSource === 'ai' && !!aiChild && !run.outlineProcessing;
  const displayRun = showingAiBranch ? aiChild : run;
  const displayObjects = showingAiBranch ? (aiMsQ.data ?? []) : session.objects;

  const quality = useMemo(() => assessObjects(session.objects, file.width, file.height), [session.objects, file.width, file.height]);
  const chartQuality = useMemo(
    () => (showingAiBranch ? assessObjects(displayObjects, file.width, file.height) : quality),
    [showingAiBranch, displayObjects, file.width, file.height, quality],
  );
  const scale = useMemo(() => buildColorScale(colorMode, session.objects, quality), [colorMode, session.objects, quality]);
  const visible = useMemo(() => session.objects.filter((o) => o.area >= minFilter), [session.objects, minFilter]);
  const chartVisible = useMemo(() => displayObjects.filter((o) => o.area >= minFilter), [displayObjects, minFilter]);
  const stats = useMemo(() => summarize(visible), [visible]);
  const maxArea = useMemo(() => Math.max(1, ...displayObjects.map((o) => o.area)), [displayObjects]);
  const selected = session.objects.find((o) => o.id === selectedId);
  const suspects = useMemo(() => [...quality.values()].filter((q) => q.level !== 'good').sort((a, b) => a.score - b.score).map((q) => q.id), [quality]);

  const save = useMutation({
    mutationFn: () => api.saveCorrection({ parentRunId: run.id, ...session.payload, changeNote: note }),
    onSuccess: (r) => {
      qc.invalidateQueries();
      toast.success(`Saved as version ${r.version}`);
      setSaveOpen(false);
      navigate(`/experiments/${experiment.id}/runs/${r.id}`);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const measureAI = useMutation({
    mutationFn: () => api.measureWithAI(run.id),
    onSuccess: (result) => {
      qc.invalidateQueries();
      navigate(`/experiments/${experiment.id}/runs/${result.id}`);
    },
  });

  const exportMut = useMutation({
    mutationFn: async (kind: 'csv' | 'png' | 'pdf') => {
      const base = `${experiment.title.replace(/\W+/g, '_').slice(0, 30)}_v${run.version}`;
      if (kind === 'csv') downloadBlob(await api.exportCsv(run.id), `${base}.csv`);
      if (kind === 'png') downloadBlob(await api.exportAnnotatedImage(run.id), `${base}_annotated.png`);
      if (kind === 'pdf') downloadBlob(await api.exportPdf(run.id), `${base}_report.pdf`);
    },
    onSuccess: () => {
      localStorage.setItem(FLAG_EXPORTED, '1');
      toast.success('Export ready');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const deleteById = (id: number) => {
    session.deleteObjects([id]);
    if (selectedId === id) setSelectedId(null);
  };
  const nextSuspect = () => {
    if (!suspects.length) return toast.info('No suspect objects — nice segmentation!');
    const i = suspects.indexOf(selectedId ?? -999);
    setSelectedId(suspects[(i + 1) % suspects.length]);
    setViewMode('interactive');
  };

  // keyboard shortcuts (see the "?" sheet)
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && k === 'z') {
        if (!editing) return;
        e.preventDefault();
        e.shiftKey ? session.redo() : session.undo();
      } else if (mod && k === 'y') {
        if (!editing) return;
        e.preventDefault();
        session.redo();
      } else if (!mod && !e.altKey) {
        if ((e.key === 'Delete' || e.key === 'Backspace') && editing && selectedId != null) {
          e.preventDefault();
          deleteById(selectedId);
        } else if (k === 'e' && isOwner) {
          setViewMode('interactive');
          setEditing((v) => !v);
          setTool('select');
        } else if (k === 's' && editing) setTool('select');
        else if (k === 'a' && isOwner) {
          setViewMode('interactive');
          setEditing(true);
          setTool('add');
        } else if (k === 'o') setShowOutlines((v) => !v);
        else if (k === 'm') setShowMask((v) => !v);
        else if (k === 'l') setShowLabels((v) => !v);
        else if (k === 'f') setFitSignal((v) => v + 1);
        else if (k === 'n') nextSuspect();
        else if (k === 'g') setAssistant(true);
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const preset = PRESETS[run.parameters.preset];
  const metricSurfaces = ['surface-sage', 'surface-sand', 'surface-clay', 'surface-lilac'];
  const statTiles = [
    { label: 'Candidate objects', value: stats.count, decimals: 0, suffix: '' },
    { label: 'Mean area', value: stats.meanArea, decimals: 0, suffix: ' px²' },
    { label: 'Mean perimeter', value: stats.meanPerimeter, decimals: 1, suffix: ' px' },
    { label: 'Mean circularity', value: stats.meanCircularity, decimals: 3, suffix: '' },
  ];

  return (
    <div className="space-y-6">
      {/* header */}
      <div className="page-heading" data-tone="sand">
        <Link to={`/experiments/${experiment.id}`} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> {experiment.title}
        </Link>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-3xl font-bold sm:text-4xl">Results</h1>
              <span className="rounded-full border border-primary/20 bg-primary/10 px-3 py-1 font-display text-lg font-semibold text-foreground">v{run.version}</span>
              <Badge tone={run.kind === 'corrected' ? 'pink' : 'cyan'}>{run.kind}</Badge>
              {run.isDemo && <DemoBadge />}
              {run.id !== runs[runs.length - 1]?.id && <Badge tone="slate">older version</Badge>}
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              {run.outlineProcessing ? 'Measurements from estimated outlines in original-image pixels' : <>{preset.name} · {POLARITY_LABEL[run.parameters.polarity]} · blur σ {run.parameters.blurSigma} · area {run.parameters.minArea}–{run.parameters.maxArea} px²</>}
              {run.changeNote ? ` · ${run.changeNote}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to={`/experiments/${experiment.id}/lab?run=${run.id}`}><Button icon={<Workflow className="h-4 w-4" />}>Pipeline</Button></Link>
            <Button icon={<Bot className="h-4 w-4" />} onClick={() => setAssistant(true)}>Ask guide</Button>
            {isOwner && <Button icon={<Send className="h-4 w-4" />} onClick={() => setReviewOpen(true)}>Send for review</Button>}
            <Link to={`/compare?runs=${[...runs.slice(-2).map((r) => r.id)].join(',')}`}>
              <Button icon={<GitCompareArrows className="h-4 w-4" />}>Compare</Button>
            </Link>
            <div className="relative">
              <Button variant="primary" icon={<Download className="h-4 w-4" />} loading={exportMut.isPending} onClick={() => setExportOpen((v) => !v)}>Export</Button>
              {exportOpen && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setExportOpen(false)} />
                  <motion.div initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="glass-strong absolute right-0 top-12 z-30 w-60 p-1.5">
                    {[
                      { k: 'csv' as const, icon: FileSpreadsheet, label: 'Measurements (CSV)' },
                      { k: 'png' as const, icon: FileImage, label: 'Annotated image (PNG)' },
                      { k: 'pdf' as const, icon: FileText, label: 'Report (PDF)' },
                    ].map((o) => (
                      <button key={o.k} onClick={() => { setExportOpen(false); exportMut.mutate(o.k); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-foreground transition hover:bg-muted">
                        <o.icon className="h-4 w-4 text-cyan-800" /> {o.label}
                      </button>
                    ))}
                  </motion.div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <ImageAssessmentCard run={run} file={file} objects={session.objects} onAsk={() => setAssistant(true)} />

      {run.outlineProcessing && run.parentRunId && (() => {
        const parent = runs.find((r) => r.id === run.parentRunId);
        if (!parent) return null;
        const delta = session.objects.length - parent.objectCount;
        const sign = delta > 0 ? `+${delta}` : `${delta}`;
        return (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-3.5 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="cyan">AI vs v{parent.version} ({parent.kind})</Badge>
              <span className="text-muted-foreground">
                AI traced <strong className="text-foreground">{session.objects.length}</strong> candidates vs <strong className="text-foreground">{parent.objectCount}</strong> in v{parent.version} ({sign}) · {run.outlineProcessing.provider} ({run.outlineProcessing.model})
              </span>
            </div>
            <Link to={`/experiments/${experiment.id}/runs/${parent.id}`} className="text-xs font-semibold text-cyan-800 underline underline-offset-4">
              View parent v{parent.version}
            </Link>
          </div>
        );
      })()}

      {!run.isDemo && !run.outlineProcessing && (isOwner || aiChild) && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card px-5 py-4">
          <div>
            <h2 className="font-display font-semibold">AI outline measurements</h2>
            <p className="text-sm text-muted-foreground">Trace candidate boundaries and calculate measurements in a new version.</p>
            {measureAI.isError && <p role="alert" className="mt-1 text-sm text-rose-800">{errorMessage(measureAI.error)}</p>}
            {session.dirty && <p className="text-xs text-muted-foreground">Save or discard your edits first.</p>}
          </div>
          <Button variant="primary" loading={measureAI.isPending} disabled={session.dirty}
            onClick={() => aiChild ? navigate(`/experiments/${experiment.id}/runs/${aiChild.id}`) : measureAI.mutate()}>
            {aiChild ? `View AI measurements · v${aiChild.version}` : measureAI.isPending ? 'Tracing candidate outlines…' : 'Measure with AI'}
          </Button>
        </div>
      )}

      {/* stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {statTiles.map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <GlassCard className={`h-full p-4 sm:p-5 ${metricSurfaces[i]}`}>
              <p className="text-xs font-medium text-muted-foreground">{s.label}</p>
              <p className="mt-1 text-2xl font-medium tabular-nums tracking-[-0.055em] sm:text-3xl"><CountUp value={s.value} decimals={s.decimals} suffix={s.suffix} /></p>
              {i === 0 && minFilter > 0 && <p className="mt-0.5 text-[11px] text-cyan-800">filtered · {session.objects.length} stored</p>}
            </GlassCard>
          </motion.div>
        ))}
      </div>

      {/* viewer + side */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <GlassCard className="space-y-4 p-4 sm:p-5" spotlight={false}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Segmented
                id="viewmode"
                size="sm"
                value={viewMode}
                onChange={(v) => { setViewMode(v); if (v === 'compare') setEditing(false); }}
                options={[{ value: 'interactive', label: 'Interactive' }, { value: 'compare', label: 'Original ↔ Segmented' }]}
              />
              {viewMode === 'interactive' && (
                <div className="glass-pill flex p-1">
                  <ToggleBtn active={showOutlines} onClick={() => setShowOutlines((v) => !v)} icon={<Eye className="h-4 w-4" />}>Outlines</ToggleBtn>
                  <ToggleBtn active={showMask} onClick={() => setShowMask((v) => !v)} icon={<Layers className="h-4 w-4" />}>Mask</ToggleBtn>
                  <ToggleBtn active={showLabels} onClick={() => setShowLabels((v) => !v)} icon={<Hash className="h-4 w-4" />}>IDs</ToggleBtn>
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                Colour by
                <select value={colorMode} onChange={(e) => setColorMode(e.target.value as ColorMode)} aria-label="Colour objects by" className="input !w-auto !py-1.5 !text-xs">
                  {COLOR_MODES.map((m) => <option key={m.value} value={m.value} className="bg-card">{m.label}</option>)}
                </select>
              </label>
              {isOwner && viewMode === 'interactive' && (
                <Button size="sm" variant={editing ? 'primary' : 'glass'} icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => { setEditing((v) => !v); setTool('select'); }}>
                  {editing ? 'Editing' : 'Edit objects'}
                </Button>
              )}
            </div>
          </div>

          {editing && viewMode === 'interactive' && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
              <EditToolbar
                tool={tool}
                onTool={setTool}
                canDelete={selectedId != null}
                onDelete={() => selectedId != null && deleteById(selectedId)}
                canUndo={session.canUndo}
                canRedo={session.canRedo}
                onUndo={session.undo}
                onRedo={session.redo}
                dirty={session.dirty}
                onReset={() => { session.reset(); setSelectedId(null); }}
                onSave={() => setSaveOpen(true)}
              />
            </motion.div>
          )}

          {viewMode === 'interactive' ? (
            <ImageCanvas
              imageUrl={file.originalUrl}
              objects={visible}
              selectedId={selectedId}
              onSelect={setSelectedId}
              mode={editing && tool === 'polygon' ? 'polygon' : editing && tool === 'add' ? 'add' : 'select'}
              onDraw={(b) => {
                const id = session.addObject(ellipseContour(b.x + b.width / 2, b.y + b.height / 2, b.width / 2, b.height / 2));
                setSelectedId(id);
                setTool('select');
              }}
              onPolygon={(contour) => {
                const id = session.addObject(contour);
                setSelectedId(id);
                setTool('select');
              }}
              showOutlines={showOutlines}
              showMask={showMask}
              showLabels={showLabels}
              colorFor={scale.fn}
              fitSignal={fitSignal}
            />
          ) : (
            <OriginalVsSegmented imageUrl={file.originalUrl} width={file.width} height={file.height} objects={visible} colorFor={scale.fn} />
          )}

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
            {colorMode === 'default' ? (
              <>
                <Legend color="bg-brand-red" label={run.outlineProcessing ? "AI-estimated candidate" : "Automated candidate"} />
                <Legend color="bg-brand-lime" label="Manually added" />
                <Legend color="bg-brand-cyan" label="Selected" />
              </>
            ) : (
              scale.legend && (
                <span className="flex items-center gap-2">
                  {scale.legend.from}
                  <i className="h-2.5 w-28 rounded-full" style={{ background: scale.legend.gradient }} />
                  {scale.legend.to}
                </span>
              )
            )}
            {session.dirty && <span className="ml-auto text-amber-800">Unsaved changes — save as a new version to keep them</span>}
          </div>
        </GlassCard>

        <div className="space-y-6">
          <GlassCard className="p-5" spotlight={false}>
            <ObjectInspector object={selected} imageUrl={file.originalUrl} population={session.objects} quality={selected ? quality.get(selected.id) : undefined} />
          </GlassCard>
          <GlassCard className="p-5" spotlight={false}>
            <SuspectsPanel quality={quality} selectedId={selectedId} onSelect={(id) => { setSelectedId(id); setViewMode('interactive'); }} canDelete={editing && viewMode === 'interactive'} onDelete={deleteById} />
          </GlassCard>
          <GlassCard className="p-5" spotlight={false}>
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">Image quality</h3>
            <QualityWarnings warnings={warnings} />
          </GlassCard>
          <GlassCard className="p-5" spotlight={false}>
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">Version history</h3>
            <RunHistory runs={runs} experimentId={experiment.id} currentRunId={run.id} />
          </GlassCard>
        </div>
      </div>

      {/* charts + table */}
      {!run.isDemo && !run.outlineProcessing && (aiChild || isOwner) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-3">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-medium text-foreground">Charts, measurements &amp; processing</span>
            <Badge tone={showingAiBranch ? 'cyan' : 'slate'}>
              {showingAiBranch ? `AI results · v${displayRun.version}` : `${run.kind} · v${run.version}`}
            </Badge>
          </div>
          {aiChild ? (
            <Segmented
              id="chart-source"
              size="sm"
              value={chartSource}
              onChange={setChartSource}
              options={[
                { value: 'current', label: `This run · v${run.version}` },
                { value: 'ai', label: `AI results · v${aiChild.version}` },
              ]}
            />
          ) : (
            <Button size="sm" variant="glass" loading={measureAI.isPending} disabled={session.dirty} onClick={() => measureAI.mutate()}>
              {measureAI.isPending ? 'Tracing AI outlines…' : 'Measure with AI'}
            </Button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <GlassCard className="p-5" spotlight={false}>
          <h3 className="mb-4 font-display text-lg font-semibold">Size distribution</h3>
          {displayObjects.length ? (
            <SizeHistogram areas={chartVisible.map((o) => o.area)} minFilter={minFilter} onFilterChange={setMinFilter} maxArea={maxArea} total={displayObjects.length} />
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">{showingAiBranch && aiMsQ.isPending ? 'Loading AI measurements…' : 'No objects to chart.'}</p>
          )}
        </GlassCard>
        <GlassCard className="p-5" spotlight={false}>
          <h3 className="mb-4 font-display text-lg font-semibold">Measurement explorer</h3>
          {displayObjects.length ? (
            <ExplorerScatter
              objects={chartVisible}
              quality={chartQuality}
              selectedId={showingAiBranch ? null : selectedId}
              onSelect={(id) => {
                if (showingAiBranch && aiChild) {
                  navigate(`/experiments/${experiment.id}/runs/${aiChild.id}`);
                  return;
                }
                setSelectedId(id);
                setViewMode('interactive');
              }}
            />
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">{showingAiBranch && aiMsQ.isPending ? 'Loading AI measurements…' : 'No objects to plot.'}</p>
          )}
        </GlassCard>
      </div>

      <GlassCard className="p-5" spotlight={false}>
        <div className="mb-4 flex items-baseline justify-between">
          <h3 className="font-display text-lg font-semibold">Measurements</h3>
          <span className="text-xs text-muted-foreground">{fmt(chartVisible.length, 0)} shown</span>
        </div>
        <MeasurementsTable
          rows={chartVisible}
          selectedId={showingAiBranch ? null : selectedId}
          onSelect={(id) => {
            if (showingAiBranch && aiChild) {
              navigate(`/experiments/${experiment.id}/runs/${aiChild.id}`);
              return;
            }
            setSelectedId(id);
          }}
        />
        <p className="mt-3 text-[11px] text-muted-foreground">Areas and lengths are in pixels (uncalibrated). {displayRun.outlineProcessing ? 'Areas are calculated from estimated polygon boundaries.' : 'Automated areas count foreground pixels.'} Objects are candidate cells and may contain errors.</p>
      </GlassCard>

      <GlassCard className="p-5 sm:p-6" spotlight={false}>
        <PipelineStrip run={displayRun} />
      </GlassCard>

      <GlassCard className="p-5 sm:p-6" spotlight={false}>
        <MethodsCard run={run} count={session.objects.length} imageUrl={file.sourceUrl ?? file.originalUrl} filename={file.filename} />
      </GlassCard>

      <SendForReviewModal open={reviewOpen} onClose={() => setReviewOpen(false)} runId={run.id} version={run.version} />
      <AssistantPanel open={assistant} onClose={() => setAssistant(false)} analysisId={run.id} />
      <Modal
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        title="Save as new version"
        description={`Creates v${(runs[runs.length - 1]?.version ?? run.version) + 1}. The current version stays untouched.`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setSaveOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={save.isPending} onClick={() => save.mutate()}>Save version</Button>
          </>
        }
      >
        <p className="mb-3 text-sm text-foreground/85">{session.payload.deleteObjectIds.length} deleted · {session.payload.addObjects.length} added</p>
        <TextArea label="Change note (optional)" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Removed debris near the top edge" />
      </Modal>
    </div>
  );
}

function ToggleBtn({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={cn('flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition', active ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground')}>
      {icon}
      {children}
    </button>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn('h-2.5 w-2.5 rounded-full', color)} /> {label}
    </span>
  );
}
