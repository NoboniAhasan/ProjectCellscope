import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowLeft, Check, CheckCircle2, Crosshair, MapPin, MessageSquarePlus, Send, X, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, DemoBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { TextArea } from '../components/ui/Field';
import { AccessDenied, ErrorState, FullSpinner } from '../components/ui/Feedback';
import { GlassCard } from '../components/ui/GlassCard';
import { Segmented } from '../components/ui/Segmented';
import { MeasurementsTable } from '../features/analysis/MeasurementsTable';
import { ObjectInspector } from '../features/analysis/ObjectInspector';
import { ReviewStatusBadge } from '../features/dashboard/ExperimentCard';
import { ImageCanvas, type Box } from '../features/image-editor/ImageCanvas';
import { useAuth } from '../hooks/useAuth';
import { useExperiment, useMeasurements, useReview, useRun } from '../hooks/queries';
import { formatDateTime } from '../lib/format';
import { PRESETS } from '../lib/presets';
import { cn } from '../lib/cn';
import { api } from '../services/api';
import { errorMessage, isForbidden } from '../services/errors';

export default function ReviewDetailPage() {
  const id = Number(useParams().id);
  const revQ = useReview(id);
  const runId = revQ.data?.assignment.runId ?? NaN;
  const expId = revQ.data?.assignment.experimentId ?? NaN;
  const runQ = useRun(runId);
  const expQ = useExperiment(expId);
  const msQ = useMeasurements(runId);

  const err = revQ.error ?? runQ.error ?? expQ.error;
  if (err) return isForbidden(err) ? <AccessDenied message={errorMessage(err)} /> : <ErrorState message={errorMessage(err)} onRetry={() => revQ.refetch()} />;
  if (!revQ.data || !runQ.data || !expQ.data || !msQ.data) return <FullSpinner label="Opening review…" />;
  const file = expQ.data.files.find((f) => f.id === runQ.data!.fileId);
  if (!file) return <ErrorState message="The image for this review is unavailable." />;

  return <ReviewView reviewId={id} data={revQ.data} run={runQ.data} experimentTitle={expQ.data.title} imageUrl={file.originalUrl} measurements={msQ.data} />;
}

function ReviewView({
  reviewId,
  data,
  run,
  experimentTitle,
  imageUrl,
  measurements,
}: {
  reviewId: number;
  data: NonNullable<ReturnType<typeof useReview>['data']>;
  run: NonNullable<ReturnType<typeof useRun>['data']>;
  experimentTitle: string;
  imageUrl: string;
  measurements: NonNullable<ReturnType<typeof useMeasurements>['data']>;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { assignment, comments, annotations } = data;
  const isReviewer = user?.id === assignment.reviewerId;
  const isResearcher = user?.id === assignment.researcherId;

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [tool, setTool] = useState<'select' | 'region'>('select');
  const [region, setRegion] = useState<Box | undefined>();
  const [suggestion, setSuggestion] = useState('');
  const [comment, setComment] = useState('');
  const [decisionNote, setDecisionNote] = useState('');

  const refresh = () => qc.invalidateQueries();
  const onErr = (e: unknown) => toast.error(errorMessage(e));

  const addAnn = useMutation({
    mutationFn: () => api.addAnnotation(reviewId, { objectId: selectedId ?? undefined, region, suggestion: suggestion.trim() }),
    onSuccess: () => { refresh(); setSuggestion(''); setRegion(undefined); toast.success('Suggestion added'); },
    onError: onErr,
  });
  const addCom = useMutation({
    mutationFn: () => api.addComment(reviewId, comment.trim()),
    onSuccess: () => { refresh(); setComment(''); },
    onError: onErr,
  });
  const decide = useMutation({
    mutationFn: (decision: 'approved' | 'changes_requested') => api.decide(reviewId, { decision, comment: decisionNote }),
    onSuccess: (a) => { refresh(); setDecisionNote(''); toast.success(a.status === 'approved' ? 'Review approved' : 'Changes requested'); },
    onError: onErr,
  });
  const resolve = useMutation({
    mutationFn: (v: { id: number; status: 'accepted' | 'rejected' }) => api.resolveAnnotation(v.id, v.status),
    onSuccess: refresh,
    onError: onErr,
  });

  const canvasAnns = useMemo(() => annotations.map((a) => ({ id: a.id, objectId: a.objectId, region: a.region })), [annotations]);
  const canSuggest = isReviewer && suggestion.trim().length > 2 && (selectedId != null || !!region);
  const selected = measurements.find((m) => m.id === selectedId);

  return (
    <div className="space-y-6">
      <div className="page-heading" data-tone="lilac">
        <Link to="/reviews" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Reviews
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="font-display text-3xl font-bold sm:text-4xl">{experimentTitle}</h1>
          <span className="rounded-full border border-primary/20 bg-primary/10 px-3 py-1 font-display text-lg font-semibold text-foreground">v{run.version}</span>
          <ReviewStatusBadge status={assignment.status} />
          {run.isDemo && <DemoBadge />}
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          {PRESETS[run.parameters.preset].name} · {run.objectCount} candidate objects · {isReviewer ? `Sent by ${assignment.researcherName}` : `Reviewer: ${assignment.reviewerName}`}
          {isReviewer && ' · read-only view'}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <GlassCard className="space-y-4 p-4 sm:p-5" spotlight={false}>
            {isReviewer && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Segmented
                  id="rtool"
                  value={tool}
                  onChange={setTool}
                  options={[
                    { value: 'select', label: <><Crosshair className="h-3.5 w-3.5" /> Select object</> },
                    { value: 'region', label: <><MapPin className="h-3.5 w-3.5" /> Mark region</> },
                  ]}
                />
                {tool === 'region' && <span className="text-xs text-amber-800">Drag on the image to mark an area</span>}
              </div>
            )}
            <ImageCanvas
              imageUrl={imageUrl}
              objects={measurements}
              selectedId={selectedId}
              onSelect={setSelectedId}
              mode={tool === 'region' && isReviewer ? 'region' : 'select'}
              onDraw={(b) => { setRegion(b); setTool('select'); }}
              annotations={canvasAnns}
            />
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-brand-red" /> Candidate</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-brand-amber" /> Has suggestion</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-brand-cyan" /> Selected</span>
            </div>
          </GlassCard>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <GlassCard className="p-5" spotlight={false}>
              <ObjectInspector object={selected} />
            </GlassCard>
            <GlassCard className="p-5" spotlight={false}>
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">Measurements</h3>
              <div className="[&>div]:max-h-64">
                <MeasurementsTable rows={measurements} selectedId={selectedId} onSelect={setSelectedId} />
              </div>
            </GlassCard>
          </div>
        </div>

        <div className="space-y-6">
          {/* suggestions */}
          <GlassCard className="p-5" spotlight={false}>
            <h3 className="mb-4 flex items-center gap-2 font-display text-lg font-semibold">
              <MessageSquarePlus className="h-5 w-5 text-amber-800" /> Suggestions
              <Badge tone="slate">{annotations.length}</Badge>
            </h3>

            {isReviewer && (
              <div className="mb-5 space-y-3 rounded-2xl border border-border bg-muted p-4">
                <p className="text-xs text-muted-foreground">
                  {selectedId != null ? <>Suggestion for <b className="text-cyan-800">object #{selectedId}</b></> : region ? <>Suggestion for the <b className="text-amber-800">marked region</b></> : 'Select an object or mark a region first.'}
                  {region && selectedId != null && ' (and the marked region)'}
                </p>
                <TextArea label="Your suggestion" value={suggestion} onChange={(e) => setSuggestion(e.target.value)} placeholder="e.g. This looks like two merged cells" />
                <div className="flex items-center justify-between">
                  {region ? <button onClick={() => setRegion(undefined)} className="text-xs text-muted-foreground hover:text-foreground">Clear region</button> : <span />}
                  <Button size="sm" variant="primary" disabled={!canSuggest} loading={addAnn.isPending} onClick={() => addAnn.mutate()}>Add suggestion</Button>
                </div>
              </div>
            )}

            {annotations.length === 0 ? (
              <p className="text-sm text-muted-foreground">No suggestions yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {annotations.map((a) => (
                  <motion.li key={a.id} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} className="rounded-xl border border-border bg-muted p-3.5">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <button onClick={() => a.objectId != null && setSelectedId(a.objectId)} className="text-xs font-medium text-amber-800 hover:underline">
                        {a.objectId != null ? `Object #${a.objectId}` : 'Region'}
                      </button>
                      <Badge tone={a.status === 'accepted' ? 'green' : a.status === 'rejected' ? 'red' : 'amber'}>{a.status}</Badge>
                    </div>
                    <p className="text-sm text-foreground">{a.suggestion}</p>
                    {isResearcher && a.status === 'open' && (
                      <div className="mt-3 flex gap-2">
                        <Button size="sm" variant="success" icon={<Check className="h-3.5 w-3.5" />} onClick={() => resolve.mutate({ id: a.id, status: 'accepted' })}>Accept</Button>
                        <Button size="sm" variant="danger" icon={<X className="h-3.5 w-3.5" />} onClick={() => resolve.mutate({ id: a.id, status: 'rejected' })}>Decline</Button>
                      </div>
                    )}
                  </motion.li>
                ))}
              </ul>
            )}
            {isResearcher && annotations.some((a) => a.status === 'accepted') && (
              <Link to={`/experiments/${assignment.experimentId}/runs/${assignment.runId}`} className="mt-4 block text-sm text-cyan-800 hover:underline">
                Apply accepted suggestions by editing this version →
              </Link>
            )}
          </GlassCard>

          {/* comments */}
          <GlassCard className="p-5" spotlight={false}>
            <h3 className="mb-4 font-display text-lg font-semibold">Discussion</h3>
            <ul className="mb-4 max-h-72 space-y-3 overflow-y-auto pr-1">
              {comments.length === 0 && <li className="text-sm text-muted-foreground">No comments yet.</li>}
              {comments.map((c) => {
                const mine = c.authorId === user?.id;
                return (
                  <li key={c.id} className={cn('flex flex-col', mine ? 'items-end' : 'items-start')}>
                    <div className={cn('max-w-[92%] rounded-2xl px-3.5 py-2.5 text-sm', mine ? 'bg-gradient-to-br from-cyan-500/25 to-violet-500/25 text-foreground' : 'border border-border bg-muted text-foreground')}>
                      {c.text}
                    </div>
                    <span className="mt-1 text-[11px] text-muted-foreground">{c.authorName} · {formatDateTime(c.createdAt)}</span>
                  </li>
                );
              })}
            </ul>
            <form onSubmit={(e) => { e.preventDefault(); if (comment.trim()) addCom.mutate(); }} className="flex gap-2">
              <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Write a comment…" aria-label="Comment" className="input" />
              <Button type="submit" variant="primary" aria-label="Send comment" disabled={!comment.trim()} loading={addCom.isPending} icon={<Send className="h-4 w-4" />} />
            </form>
          </GlassCard>

          {/* decision */}
          {isReviewer && (
            <GlassCard strong className="gradient-border p-5" spotlight={false}>
              <h3 className="mb-1 font-display text-lg font-semibold">Your decision</h3>
              <p className="mb-4 text-sm text-muted-foreground">Current status: <ReviewStatusBadge status={assignment.status} /></p>
              <TextArea label="Comment (optional)" value={decisionNote} onChange={(e) => setDecisionNote(e.target.value)} placeholder="Summarise your feedback" />
              <div className="mt-4 grid grid-cols-2 gap-3">
                <Button variant="success" icon={<CheckCircle2 className="h-4 w-4" />} loading={decide.isPending && decide.variables === 'approved'} onClick={() => decide.mutate('approved')}>Approve</Button>
                <Button variant="danger" icon={<XCircle className="h-4 w-4" />} loading={decide.isPending && decide.variables === 'changes_requested'} onClick={() => decide.mutate('changes_requested')}>Request changes</Button>
              </div>
            </GlassCard>
          )}
        </div>
      </div>
    </div>
  );
}
