import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowRight, Plus, Sparkles, Workflow } from 'lucide-react';
import { toast } from 'sonner';
import { Button, buttonVariants } from '../components/ui/Button';
import { ErrorState, Skeleton } from '../components/ui/Feedback';
import { GlassCard } from '../components/ui/GlassCard';
import { ActivityFeed } from '../features/dashboard/ActivityFeed';
import { ExperimentCard, ReviewStatusBadge } from '../features/dashboard/ExperimentCard';
import { GettingStarted } from '../features/dashboard/GettingStarted';
import { StatsRow } from '../features/dashboard/StatsRow';
import { useAuth } from '../hooks/useAuth';
import { useAllRuns, useAssignedReviews, useExperiments } from '../hooks/queries';
import { STAGES } from '../lib/pipelineInfo';
import { timeAgo } from '../lib/format';
import { USE_MOCK, api } from '../services/api';
import { errorMessage } from '../services/errors';

export default function DashboardPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const exps = useExperiments('');
  const allRuns = useAllRuns();
  const reviews = useAssignedReviews();
  const activity = useQuery({ queryKey: ['activity', 'all'], queryFn: () => api.getActivity() });
  const sample = useMutation({
    mutationFn: () => api.loadSampleData(),
    onSuccess: (n) => {
      qc.invalidateQueries();
      toast.success(n ? `Loaded ${n} sample experiment${n > 1 ? 's' : ''}` : 'Sample experiments are already loaded');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const firstName = user?.name.replace(/^(Dr\.|Prof\.)\s*/i, '').split(' ')[0];
  const runs = (allRuns.data ?? []).flatMap((g) => g.runs);
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="space-y-8">
      <div className="page-heading flex flex-wrap items-end justify-between gap-4" data-tone="sage" data-image="amber">
        <div>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="eyebrow text-primary">Researcher workspace</motion.p>
          <h1 className="mt-2 text-4xl sm:text-5xl">
            {greet}, <span className="gradient-text">{firstName}</span>
          </h1>
        </div>
        <div className="flex flex-wrap gap-3">
          {USE_MOCK && <Button icon={<Sparkles className="h-4 w-4" />} loading={sample.isPending} onClick={() => sample.mutate()}>Load sample data</Button>}
          <Link to="/experiments?new=1" className={buttonVariants({ variant: 'primary' })}><Plus size={16} /> New experiment</Link>
        </div>
      </div>

      {exps.isPending ? (
        <div role="status" aria-label="Loading workspace counts" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {['experiments', 'images', 'analysed', 'reviews'].map((key) => <Skeleton key={key} className="h-28" />)}
        </div>
      ) : exps.isError ? (
        <ErrorState message="Couldn’t load experiments." onRetry={() => exps.refetch()} />
      ) : <StatsRow experiments={exps.data} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <GlassCard className="p-6" spotlight={false}>
          {exps.isPending || allRuns.isPending ? <Skeleton className="h-48" />
            : exps.isError || allRuns.isError ? <ErrorState message="Couldn’t load workspace progress." onRetry={() => { void exps.refetch(); void allRuns.refetch(); }} />
            : <GettingStarted experiments={exps.data} runs={runs} />}
        </GlassCard>

        <div className="space-y-6">
          <GlassCard strong className="surface-clay relative overflow-hidden p-6" spotlight={false}>
            <p className="relative text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-800">Pipeline Lab</p>
            <h3 className="relative mt-1 font-display text-xl font-semibold">See all nine processing steps</h3>
            <p className="relative mt-1 text-sm text-muted-foreground">Step through grayscale, blur, threshold, morphology, watershed and more — with live controls.</p>
            <div className="relative mt-4 flex items-center gap-1.5">
              {STAGES.map((s, i) => (
                <span key={s.id} title={s.short} className="stage-tick h-1.5 flex-1 rounded-full bg-primary/30" style={{ animationDelay: `${i * 90}ms` }} />
              ))}
            </div>
            <Link to="/lab" className={`relative mt-5 ${buttonVariants({ variant: 'primary' })}`}><Workflow size={16} /> Open Pipeline Lab</Link>
          </GlassCard>

          <GlassCard className="p-6" spotlight={false}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold">Review inbox</h3>
              <Link to="/reviews" className="flex items-center gap-1 text-xs text-primary hover:text-primary/80">All reviews <ArrowRight className="h-3 w-3" /></Link>
            </div>
            {reviews.isPending ? <Skeleton className="h-20" />
              : reviews.isError ? <ErrorState message="Couldn’t load reviews." onRetry={() => reviews.refetch()} />
              : reviews.data.length ? (
              <ul className="space-y-2">
                {reviews.data.slice(0, 3).map((r) => (
                  <li key={r.id}>
                    <Link to={`/reviews/${r.id}`} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted px-3.5 py-2.5 text-sm transition hover:border-border">
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-foreground">{r.experimentTitle}</span>
                        <span className="text-xs text-muted-foreground">v{r.runVersion} → {r.reviewerName} · {timeAgo(r.assignedAt)}</span>
                      </span>
                      <ReviewStatusBadge status={r.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No reviews yet. Open an analysis and choose <b className="text-muted-foreground">Send for review</b>.</p>
            )}
          </GlassCard>
        </div>
      </div>

      {!!exps.data?.length && (
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold">Recent experiments</h2>
            <Link to="/experiments" className="flex items-center gap-1 text-sm text-primary hover:text-primary/80">View all <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {exps.data.slice(0, 3).map((e, i) => <ExperimentCard key={e.id} experiment={e} index={i} onDelete={() => toast.info('Open the Experiments page to delete')} />)}
          </div>
        </section>
      )}

      <GlassCard className="p-6" spotlight={false}>
        <h2 className="mb-4 font-display text-xl font-semibold">Recent activity</h2>
        {activity.isError ? <ErrorState message="Couldn’t load recent activity." onRetry={() => activity.refetch()} />
          : <ActivityFeed events={activity.data} loading={activity.isLoading} limit={8} showExperiment />}
      </GlassCard>
    </div>
  );
}
