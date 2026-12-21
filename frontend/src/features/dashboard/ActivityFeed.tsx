import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle2, FilePlus2, FlaskConical, GitBranch, Lightbulb, MessageSquare, ScanSearch, Send, Users, type LucideIcon } from 'lucide-react';
import { Skeleton } from '../../components/ui/Feedback';
import { timeAgo } from '../../lib/format';
import type { ActivityEvent } from '../../types';

const META: Record<ActivityEvent['type'], { icon: LucideIcon; tone: string }> = {
  created: { icon: FlaskConical, tone: 'text-primary bg-primary/10' },
  upload: { icon: FilePlus2, tone: 'text-foreground/85 bg-muted' },
  analysis: { icon: ScanSearch, tone: 'text-primary bg-primary/10' },
  correction: { icon: GitBranch, tone: 'text-amber-800 bg-[var(--sand)]' },
  collaborator: { icon: Users, tone: 'text-violet-800 bg-violet-400/15' },
  review_sent: { icon: Send, tone: 'text-amber-800 bg-[var(--sand)]' },
  comment: { icon: MessageSquare, tone: 'text-foreground/85 bg-muted' },
  suggestion: { icon: Lightbulb, tone: 'text-amber-800 bg-amber-400/15' },
  decision: { icon: CheckCircle2, tone: 'text-emerald-800 bg-emerald-400/15' },
};

function target(e: ActivityEvent): string {
  if (e.reviewId) return `/reviews/${e.reviewId}`;
  if (e.runId) return `/experiments/${e.experimentId}/runs/${e.runId}`;
  return `/experiments/${e.experimentId}`;
}

export function ActivityFeed({ events, loading, limit = 8, showExperiment }: { events?: ActivityEvent[]; loading?: boolean; limit?: number; showExperiment?: boolean }) {
  if (loading) return <div className="space-y-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)}</div>;
  if (!events?.length) return <p className="py-6 text-center text-sm text-muted-foreground">No activity yet — it will appear here as you work.</p>;
  return (
    <ol className="relative space-y-1 before:absolute before:bottom-4 before:left-[19px] before:top-4 before:w-px before:bg-gradient-to-b before:from-primary/30 before:to-transparent">
      {events.slice(0, limit).map((e, i) => {
        const m = META[e.type];
        return (
          <motion.li key={e.id} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}>
            <Link to={target(e)} className="group relative flex gap-3 rounded-xl px-1.5 py-2 transition hover:bg-muted">
              <span className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${m.tone}`}>
                <m.icon className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-medium text-foreground">{e.title}</span>
                  <span className="shrink-0 text-[11px] text-muted-foreground">{timeAgo(e.at)}</span>
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {[showExperiment && e.experimentTitle, e.actor, e.detail].filter(Boolean).join(' · ')}
                </span>
              </span>
            </Link>
          </motion.li>
        );
      })}
    </ol>
  );
}
