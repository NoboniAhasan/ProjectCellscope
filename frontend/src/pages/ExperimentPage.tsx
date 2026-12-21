import { MediaImage } from '../components/ui/MediaImage';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, ChevronDown, FlaskConical, MessagesSquare, Play, SlidersHorizontal, Users, Workflow } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { AccessDenied, EmptyState, ErrorState, FullSpinner } from '../components/ui/Feedback';
import { GlassCard } from '../components/ui/GlassCard';
import { Segmented } from '../components/ui/Segmented';
import { SliderField } from '../components/ui/SliderField';
import { AnalysisOverlay } from '../features/analysis/AnalysisOverlay';
import { PresetPicker } from '../features/analysis/PresetPicker';
import { QualityScorecard } from '../features/analysis/QualityScorecard';
import { RunHistory } from '../features/analysis/RunHistory';
import { UploadZone } from '../features/analysis/UploadZone';
import { WorkflowRail } from '../features/analysis/WorkflowRail';
import { ActivityFeed } from '../features/dashboard/ActivityFeed';
import { ReviewStatusBadge } from '../features/dashboard/ExperimentCard';
import { CollaboratorsModal } from '../features/experiments/CollaboratorsModal';
import { useAuth } from '../hooks/useAuth';
import { useExperiment, useExperimentReviews, useRuns } from '../hooks/queries';
import { defaultParameters, PRESETS } from '../lib/presets';
import { formatBytes, formatDate, timeAgo } from '../lib/format';
import { cn } from '../lib/cn';
import { api } from '../services/api';
import { errorMessage, isForbidden, isNotFound } from '../services/errors';
import type { AnalysisParameters } from '../types';

const num = (msg: string) => z.number({ invalid_type_error: msg, required_error: msg });
export const settingsSchema = z
  .object({
    preset: z.enum(['fluorescence', 'dark_stained', 'low_contrast']),
    polarity: z.enum(['bright_on_dark', 'dark_on_bright']),
    thresholdMethod: z.enum(['otsu', 'manual']),
    thresholdValue: z.number().min(0).max(255).optional(),
    blurSigma: num('Enter a number').min(0.5, 'Min 0.5').max(5, 'Max 5'),
    minArea: num('Enter a number').min(1, 'Must be at least 1'),
    maxArea: num('Enter a number').min(2),
    morphRadius: z.number().min(0).max(3),
    splitTouching: z.boolean(),
    splitSensitivity: z.number().min(0).max(100),
  })
  .refine((v) => v.maxArea > v.minArea, { message: 'Max area must be larger than min area', path: ['maxArea'] });
type Settings = z.infer<typeof settingsSchema>;

export default function ExperimentPage() {
  const id = Number(useParams().id);
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const expQ = useExperiment(id);
  const runsQ = useRuns(id);
  const reviewsQ = useExperimentReviews(id);
  const activityQ = useQuery({ queryKey: ['activity', 'exp', id], queryFn: () => api.getActivity({ experimentId: id }), enabled: Number.isFinite(id) });
  const [pickedFile, setPickedFile] = useState<number | null>(null);
  const [advanced, setAdvanced] = useState(false);
  const [collabOpen, setCollabOpen] = useState(false);

  const exp = expQ.data;
  const fileId = pickedFile ?? exp?.files[exp.files.length - 1]?.id ?? null;
  const file = exp?.files.find((f) => f.id === fileId);

  const { handleSubmit, watch, setValue, getValues, formState: { errors } } = useForm<Settings>({
    resolver: zodResolver(settingsSchema),
    defaultValues: defaultParameters('fluorescence') as Settings,
  });
  const v = watch();

  const applyPreset = (p: Settings['preset']) => {
    const d = defaultParameters(p);
    setValue('preset', p);
    setValue('polarity', d.polarity);
    setValue('blurSigma', d.blurSigma);
    setValue('minArea', d.minArea);
    setValue('maxArea', d.maxArea);
  };
  const set = (k: keyof Settings, val: Settings[keyof Settings]) => setValue(k, val as never, { shouldValidate: true });

  const report = useQuery({
    queryKey: ['quality-report', id, fileId],
    queryFn: () => api.getQualityReport({ experimentId: id, fileId: fileId! }),
    enabled: fileId != null,
    staleTime: 60_000,
  });

  const run = useMutation({
    mutationFn: (s: Settings) => api.runAnalysis({ experimentId: id, fileId: fileId!, parameters: s as AnalysisParameters }),
    onSuccess: (r) => {
      qc.invalidateQueries();
      toast.success(`Analysis complete — ${r.objectCount} candidate objects found`);
      navigate(`/experiments/${id}/runs/${r.id}`);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [id]);

  if (expQ.isLoading) return <FullSpinner label="Opening experiment…" />;
  if (expQ.isError) {
    if (isForbidden(expQ.error)) return <AccessDenied message={errorMessage(expQ.error)} />;
    if (isNotFound(expQ.error)) return <EmptyState icon={<FlaskConical className="h-8 w-8" />} title="Experiment not found" action={<Link to="/experiments"><Button>Back to experiments</Button></Link>} />;
    return <ErrorState message={errorMessage(expQ.error)} onRetry={() => expQ.refetch()} />;
  }
  if (!exp) return null;

  const runs = runsQ.data ?? [];
  const reviews = reviewsQ.data ?? [];
  const isOwner = user?.id === exp.ownerId;
  const workflow = [
    exp.files.length > 0,
    runs.length > 0,
    runs.some((r) => r.objectCount > 0),
    runs.some((r) => r.kind === 'corrected'),
    reviews.length > 0,
  ];

  return (
    <div className="space-y-6">
      <div className="page-heading" data-tone="sage">
        <Link to="/experiments" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Experiments
        </Link>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold sm:text-4xl">{exp.title}</h1>
            <p className="mt-1.5 max-w-2xl text-muted-foreground">{exp.description || 'No description.'}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!isOwner && <Badge tone="violet">Shared with you</Badge>}
            {exp.sampleReference && <Badge tone="violet">{exp.sampleReference}</Badge>}
            <ReviewStatusBadge status={exp.reviewStatus} />
            <Badge tone="slate">Created {formatDate(exp.createdAt)}</Badge>
            <Button size="sm" variant="glass" icon={<Users className="h-3.5 w-3.5" />} onClick={() => setCollabOpen(true)}>
              Collaborators{exp.collaboratorCount ? ` (${exp.collaboratorCount})` : ''}
            </Button>
          </div>
        </div>
      </div>

      <WorkflowRail done={workflow} />
      <CollaboratorsModal open={collabOpen} onClose={() => setCollabOpen(false)} experimentId={exp.id} isOwner={isOwner} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {/* left — image workspace */}
        <div className="space-y-6">
          <GlassCard className="p-5 sm:p-6" spotlight={false}>
            <h2 className="mb-4 flex items-center gap-3 text-lg font-semibold">Uploaded image</h2>
            {!exp.files.length ? (
              <UploadZone experimentId={id} onUploaded={(f) => setPickedFile(f.id)} />
            ) : (
              <div className="space-y-4">
                <div className="relative overflow-hidden rounded-2xl border border-border bg-ink-950">
                  {file && <MediaImage src={file.originalUrl} alt={file.filename} className="mx-auto max-h-[460px] w-full object-contain" />}
                  <AnalysisOverlay active={run.isPending} />
                  {file && (
                    <div className="absolute left-3 top-3 flex flex-wrap gap-2">
                      <Badge tone="slate" className="image-label backdrop-blur">{file.filename}</Badge>
                      <Badge tone="slate" className="image-label backdrop-blur">{file.width}×{file.height} · {formatBytes(file.sizeBytes)}</Badge>
                    </div>
                  )}
                </div>
                {exp.files.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {exp.files.map((f) => (
                      <button key={f.id} onClick={() => setPickedFile(f.id)} aria-label={`Select ${f.filename}`} className={cn('relative h-16 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition', f.id === fileId ? 'border-cyan-300' : 'border-border opacity-60 hover:opacity-100')}>
                        <MediaImage src={f.originalUrl} alt="" className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
                <UploadZone experimentId={id} compact onUploaded={(f) => setPickedFile(f.id)} />
              </div>
            )}
          </GlassCard>

          {file && (
            <GlassCard className="p-5 sm:p-6" spotlight={false}>
              <h2 className="mb-5 text-lg font-semibold">Image quality scorecard</h2>
              <QualityScorecard report={report.data} loading={report.isLoading} />
            </GlassCard>
          )}

          <GlassCard className="p-5 sm:p-6" spotlight={false}>
            <h2 className="mb-5 text-lg font-semibold">Analyses &amp; versions</h2>
            <RunHistory runs={runs} experimentId={id} />
          </GlassCard>

          <GlassCard className="p-5 sm:p-6" spotlight={false}>
            <h2 className="mb-4 text-lg font-semibold">Activity</h2>
            <ActivityFeed events={activityQ.data} loading={activityQ.isLoading} limit={10} />
          </GlassCard>
        </div>

        {/* right — analysis settings (slide-4 interface concept) */}
        <div className="space-y-6">
          <GlassCard strong className={cn('p-5 transition-opacity sm:p-6 lg:sticky lg:top-28', !file && 'pointer-events-none opacity-50')} spotlight={false}>
            <h2 className="mb-5 flex items-center gap-2 text-lg font-semibold"><SlidersHorizontal className="h-5 w-5 text-cyan-800" /> Analysis settings</h2>
            <form onSubmit={handleSubmit((s) => run.mutate(s))} className="space-y-6" noValidate>
              <div>
                <span className="label">Cell type</span>
                <PresetPicker value={v.preset} onChange={applyPreset} list />
                <p className="mt-2 text-xs text-muted-foreground">{PRESETS[v.preset].description}</p>
              </div>

              <div>
                <span className="label">Foreground polarity</span>
                <Segmented id="polarity" value={v.polarity} onChange={(p) => set('polarity', p)} options={[{ value: 'bright_on_dark', label: 'Bright cells' }, { value: 'dark_on_bright', label: 'Dark cells' }]} />
              </div>

              <div className="space-y-4">
                <Segmented id="thr" size="sm" value={v.thresholdMethod} onChange={(m) => { set('thresholdMethod', m); if (m === 'manual' && v.thresholdValue == null) set('thresholdValue', 128); }} options={[{ value: 'otsu', label: 'Auto threshold' }, { value: 'manual', label: 'Manual' }]} />
                <SliderField label="Threshold" value={v.thresholdValue ?? 128} min={0} max={255} disabled={v.thresholdMethod !== 'manual'} onChange={(n) => set('thresholdValue', n)} hint={v.thresholdMethod === 'otsu' ? 'Otsu’s method picks this automatically.' : undefined} format={(n) => (v.thresholdMethod === 'otsu' ? 'auto' : String(n))} />
                <SliderField label="Min cell size" value={v.minArea} min={1} max={2000} step={5} unit=" px²" onChange={(n) => set('minArea', Math.min(n, v.maxArea - 1))} />
                <SliderField label="Max cell size" value={v.maxArea} min={100} max={50000} step={100} unit=" px²" onChange={(n) => set('maxArea', Math.max(n, v.minArea + 1))} />
                {errors.maxArea && <p className="text-xs text-rose-800">{errors.maxArea.message}</p>}
              </div>

              <div className="rounded-2xl border border-border bg-muted">
                <button type="button" onClick={() => setAdvanced((a) => !a)} aria-expanded={advanced} className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium text-foreground">
                  Advanced pipeline options
                  <ChevronDown className={cn('h-4 w-4 transition', advanced && 'rotate-180')} />
                </button>
                {advanced && (
                  <div className="space-y-4 border-t border-border p-4">
                    <SliderField label="Gaussian blur σ" value={v.blurSigma} min={0.5} max={5} step={0.5} onChange={(n) => set('blurSigma', n)} />
                    <SliderField label="Morphology radius" value={v.morphRadius ?? 1} min={0} max={3} unit=" px" onChange={(n) => set('morphRadius', n)} />
                    <button type="button" role="switch" aria-checked={v.splitTouching !== false} onClick={() => set('splitTouching', v.splitTouching === false)} className="flex w-full items-center justify-between text-sm text-foreground">
                      Split touching cells (watershed)
                      <span className={cn('relative h-6 w-11 rounded-full transition', v.splitTouching !== false ? 'bg-gradient-to-r from-cyan-400 to-violet-500' : 'bg-muted')}>
                        <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-muted shadow transition-all', v.splitTouching !== false ? 'left-[1.375rem]' : 'left-0.5')} />
                      </span>
                    </button>
                    <SliderField label="Split sensitivity" value={v.splitSensitivity ?? 60} min={0} max={100} step={5} disabled={v.splitTouching === false} onChange={(n) => set('splitSensitivity', n)} />
                  </div>
                )}
              </div>

              <div className="space-y-3 border-t border-border pt-5">
                <Button type="submit" variant="primary" size="lg" className="w-full" loading={run.isPending} disabled={!file} icon={<Play className="h-4 w-4" />}>
                  Run analysis
                </Button>
                <Button type="button" className="w-full" disabled={!file} icon={<Workflow className="h-4 w-4" />} onClick={() => navigate(`/experiments/${id}/lab?file=${fileId}`, { state: { params: getValues() } })}>
                  Preview the pipeline
                </Button>
                <p className="text-center text-[11px] text-muted-foreground">Results are <b className="text-muted-foreground">candidate cells</b> with areas measured in px².</p>
              </div>
            </form>
          </GlassCard>

          <GlassCard className="p-5 sm:p-6" spotlight={false}>
            <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold"><MessagesSquare className="h-5 w-5 text-violet-800" /> Reviews</h2>
            {reviews.length ? (
              <ul className="space-y-2">
                {reviews.map((r) => (
                  <li key={r.id}>
                    <Link to={`/reviews/${r.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted px-3.5 py-3 text-sm transition hover:-translate-y-0.5 hover:border-border hover:bg-muted">
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-foreground">v{r.runVersion} → {r.reviewerName}</span>
                        <span className="text-xs text-muted-foreground">{timeAgo(r.assignedAt)}</span>
                      </span>
                      <ReviewStatusBadge status={r.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No reviews yet. Open an analysis and use <b className="text-muted-foreground">Send for review</b>.</p>
            )}
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
