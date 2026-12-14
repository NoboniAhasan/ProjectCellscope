import { useDeferredValue, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { FlaskConical, Plus, Search, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/Feedback';
import { Modal } from '../components/ui/Modal';
import { CreateExperimentModal } from '../features/dashboard/CreateExperimentModal';
import { ExperimentCard } from '../features/dashboard/ExperimentCard';
import { StatsRow } from '../features/dashboard/StatsRow';
import { useAuth } from '../hooks/useAuth';
import { useExperiments } from '../hooks/queries';
import { USE_MOCK, api } from '../services/api';
import { errorMessage } from '../services/errors';
import type { Experiment } from '../types';

export default function ExperimentsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const deferred = useDeferredValue(search);
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(false);
  useEffect(() => {
    if (params.get('new')) {
      setCreating(true);
      setParams({}, { replace: true });
    }
  }, [params, setParams]);
  const [toDelete, setToDelete] = useState<Experiment | null>(null);
  const q = useExperiments(deferred);
  const all = useExperiments('');

  const sample = useMutation({
    mutationFn: () => api.loadSampleData(),
    onSuccess: (n) => {
      qc.invalidateQueries();
      toast.success(n ? `Loaded ${n} sample experiment${n > 1 ? 's' : ''}` : 'Sample experiments are already loaded');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const del = useMutation({
    mutationFn: (id: number) => api.deleteExperiment(id),
    onSuccess: () => {
      qc.invalidateQueries();
      toast.success('Experiment deleted');
      setToDelete(null);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const firstName = user?.name.replace(/^(Dr\.|Prof\.)\s*/i, '').split(' ')[0];

  return (
    <div className="space-y-8">
      <div className="page-heading flex flex-wrap items-end justify-between gap-4" data-tone="sand">
        <div>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            {firstName}’s lab bench
          </motion.p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            <span className="gradient-text">Experiments</span>
          </h1>
        </div>
        <div className="flex flex-wrap gap-3">
          {USE_MOCK && <Button icon={<Sparkles className="h-4 w-4" />} loading={sample.isPending} onClick={() => sample.mutate()}>
            Load sample data
          </Button>}
          <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>
            New experiment
          </Button>
        </div>
      </div>

      <StatsRow experiments={all.data ?? []} />

      <div className="glass flex items-center gap-3 px-4 py-1">
        <Search className="h-4 w-4 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search experiments by title, description or reference…"
          aria-label="Search experiments"
          className="w-full bg-transparent py-3 text-sm text-foreground placeholder-slate-500 outline-none"
        />
      </div>

      {q.isLoading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-72 !rounded-3xl" />
          ))}
        </div>
      ) : q.isError ? (
        <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />
      ) : q.data && q.data.length === 0 ? (
        deferred ? (
          <EmptyState icon={<Search className="h-8 w-8" />} title="No matches" description={`Nothing found for “${deferred}”.`} />
        ) : (
          <EmptyState
            icon={<FlaskConical className="h-8 w-8" />}
            title="Your lab bench is empty"
            description="Create your first experiment to upload and analyse images."
            action={
              <>
                <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>
                  New experiment
                </Button>
                {USE_MOCK && <Button icon={<Sparkles className="h-4 w-4" />} loading={sample.isPending} onClick={() => sample.mutate()}>
                  Load sample data
                </Button>}
              </>
            }
          />
        )
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {q.data!.map((e, i) => (
            <ExperimentCard key={e.id} experiment={e} index={i} onDelete={setToDelete} />
          ))}
        </div>
      )}

      <CreateExperimentModal open={creating} onClose={() => setCreating(false)} />
      <Modal
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        size="sm"
        title="Delete experiment?"
        description="This permanently removes the images, analyses and reviews in this experiment."
        footer={
          <>
            <Button variant="ghost" onClick={() => setToDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={del.isPending} onClick={() => toDelete && del.mutate(toDelete.id)}>
              Delete
            </Button>
          </>
        }
      >
        <p className="text-sm text-foreground/85">“{toDelete?.title}”</p>
      </Modal>
    </div>
  );
}
