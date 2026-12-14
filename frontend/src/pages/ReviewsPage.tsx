import { MediaImage } from '../components/ui/MediaImage';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Inbox, MessagesSquare } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/Feedback';
import { GlassCard } from '../components/ui/GlassCard';
import { ReviewStatusBadge } from '../features/dashboard/ExperimentCard';
import { useAuth } from '../hooks/useAuth';
import { useAssignedReviews } from '../hooks/queries';
import { timeAgo } from '../lib/format';
import { errorMessage } from '../services/errors';

export default function ReviewsPage() {
  const { user } = useAuth();
  const q = useAssignedReviews();
  const isReviewer = user?.role === 'reviewer';

  return (
    <div className="space-y-8">
      <div className="page-heading" data-tone="lilac">
        <p className="text-sm text-violet-800/80">{isReviewer ? 'Reviewer workspace' : 'Review requests'}</p>
        <h1 className="mt-1 font-display text-3xl font-bold sm:text-4xl">
          {isReviewer ? 'Assigned ' : 'Sent '}
          <span className="gradient-text">reviews</span>
        </h1>
        <p className="mt-2 max-w-xl text-muted-foreground">
          {isReviewer
            ? 'You can only see analyses that researchers have explicitly assigned to you.'
            : 'Track the feedback on analyses you have sent to reviewers.'}
        </p>
      </div>

      {q.isLoading ? (
        <div className="space-y-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 !rounded-3xl" />)}</div>
      ) : q.isError ? (
        <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />
      ) : !q.data?.length ? (
        <EmptyState
          icon={<Inbox className="h-8 w-8" />}
          title={isReviewer ? 'Nothing assigned yet' : 'No reviews sent yet'}
          description={
            isReviewer
              ? `Researchers can send you work using your email address: ${user?.email}`
              : 'Open an analysis and choose “Send for review” to request feedback.'
          }
          action={!isReviewer && <Link to="/dashboard"><Button variant="primary">Go to dashboard</Button></Link>}
        />
      ) : (
        <div className="grid gap-4">
          {q.data.map((r, i) => (
            <motion.div key={r.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} whileHover={{ y: -3 }}>
              <Link to={`/reviews/${r.id}`}>
                <GlassCard className="group flex flex-wrap items-center gap-5 p-5">
                  <div className="h-20 w-28 shrink-0 overflow-hidden rounded-xl border border-border bg-ink-800">
                    {r.experiment.files[0] ? (
                      <MediaImage src={r.experiment.files[0].originalUrl} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" />
                    ) : (
                      <MessagesSquare className="m-auto mt-6 h-8 w-8 text-muted-foreground/80" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-lg font-semibold">{r.experimentTitle}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Version {r.runVersion} · {isReviewer ? `from ${r.researcherName}` : `to ${r.reviewerName}`} · {timeAgo(r.assignedAt)}
                    </p>
                  </div>
                  <ReviewStatusBadge status={r.status} />
                  <ArrowRight className="h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-foreground" />
                </GlassCard>
              </Link>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
