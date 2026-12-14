import { useRef } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Play } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, DemoBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { AccessDenied, ErrorState, FullSpinner } from '../components/ui/Feedback';
import { PipelineLab } from '../features/pipeline/PipelineLab';
import { useExperiment, useRun } from '../hooks/queries';
import { defaultParameters } from '../lib/presets';
import { api } from '../services/api';
import { errorMessage, isForbidden } from '../services/errors';
import type { AnalysisParameters } from '../types';

/** Pipeline Lab bound to an experiment image (and, optionally, the settings of an existing analysis). */
export default function ExperimentPipelinePage() {
  const expId = Number(useParams().id);
  const [qs] = useSearchParams();
  const loc = useLocation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const runId = Number(qs.get('run'));
  const expQ = useExperiment(expId);
  const runQ = useRun(Number.isFinite(runId) && runId > 0 ? runId : NaN);
  const latest = useRef<AnalysisParameters | null>(null);

  const run = useMutation({
    mutationFn: (v: { fileId: number; params: AnalysisParameters }) => api.runAnalysis({ experimentId: expId, fileId: v.fileId, parameters: v.params }),
    onSuccess: (r) => {
      qc.invalidateQueries();
      toast.success(`Analysis complete — ${r.objectCount} candidate objects`);
      navigate(`/experiments/${expId}/runs/${r.id}`);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (expQ.isError) return isForbidden(expQ.error) ? <AccessDenied /> : <ErrorState message={errorMessage(expQ.error)} onRetry={() => expQ.refetch()} />;
  if (!expQ.data || (qs.get('run') && runQ.isLoading)) return <FullSpinner label="Preparing the lab…" />;
  const exp = expQ.data;
  const wantedFile = runQ.data?.fileId ?? Number(qs.get('file'));
  const file = exp.files.find((f) => f.id === wantedFile) ?? exp.files[exp.files.length - 1];
  if (!file) return <ErrorState message="This experiment has no image yet. Upload one first." />;
  const initial = (loc.state as { params?: AnalysisParameters } | null)?.params ?? runQ.data?.parameters ?? defaultParameters('fluorescence');

  return (
    <div className="space-y-6">
      <div className="page-heading" data-tone="clay">
        <Link to={runQ.data ? `/experiments/${expId}/runs/${runQ.data.id}` : `/experiments/${expId}`} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> {exp.title}
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="font-display text-3xl font-bold sm:text-4xl">Pipeline <span className="gradient-text">Lab</span></h1>
          <Badge tone="slate">{file.filename}</Badge>
          {runQ.data && <Badge tone="cyan">settings from v{runQ.data.version}</Badge>}
          {exp.isDemo && <DemoBadge />}
        </div>
        <p className="mt-2 max-w-2xl text-muted-foreground">Explore a browser preview of each stage. Run an analysis to save results with the current settings.</p>
      </div>
      <PipelineLab
        key={`${file.id}-${runId || 0}`}
        imageUrl={file.originalUrl}
        meta={{ filename: file.filename, fileType: file.fileType, sizeBytes: file.sizeBytes }}
        initialParams={initial}
        onParamsChange={(p) => (latest.current = p)}
        actions={
          <Button variant="primary" icon={<Play className="h-4 w-4" />} loading={run.isPending} onClick={() => run.mutate({ fileId: file.id, params: latest.current ?? initial })}>
            Run analysis with these settings
          </Button>
        }
      />
    </div>
  );
}
