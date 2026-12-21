import { MediaImage } from '../../components/ui/MediaImage';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FlaskConical, Images, Trash2, Users } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { GlassCard } from '../../components/ui/GlassCard';
import { useAuth } from '../../hooks/useAuth';
import { timeAgo } from '../../lib/format';
import type { Experiment } from '../../types';

export function ReviewStatusBadge({ status }: { status?: Experiment['reviewStatus'] }) {
  if (!status) return null;
  const map = {
    pending: ['amber', 'Review pending'],
    approved: ['green', 'Approved'],
    changes_requested: ['red', 'Changes requested'],
  } as const;
  const [tone, label] = map[status];
  return <Badge tone={tone}>{label}</Badge>;
}

export function ExperimentCard({
  experiment: e,
  index,
  onDelete,
}: {
  experiment: Experiment;
  index: number;
  onDelete: (e: Experiment) => void;
}) {
  const { user } = useAuth();
  const isOwner = !user || user.id === e.ownerId;
  const thumb = e.files[0]?.originalUrl;
  return (
    <motion.div
      initial={{ opacity: 0, y: 26 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 8) * 0.06, duration: 0.5 }}
      whileHover={{ y: -6 }}
      className="group relative"
    >
      <Link to={`/experiments/${e.id}`} className="block">
        <GlassCard className="overflow-hidden" spotlight={false}>
          <div className="relative h-44 overflow-hidden bg-background">
            {thumb ? (
              <MediaImage
                src={thumb}
                alt=""
                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
              />
            ) : (
              <div className="flex h-full items-center justify-center bg-[var(--sage)]">
                <FlaskConical className="h-10 w-10 text-foreground" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex flex-wrap items-center gap-1.5">
              <ReviewStatusBadge status={e.reviewStatus} />
              {e.latestRunId && <Badge tone="cyan">Analysed</Badge>}
              {!isOwner && <Badge tone="violet">Shared</Badge>}
              {!!e.collaboratorCount && e.collaboratorCount > 0 && (
                <Badge tone="slate" className="gap-1"><Users className="h-3 w-3" /> {e.collaboratorCount}</Badge>
              )}
            </div>
          </div>
          <div className="p-5">
            <h3 className="line-clamp-1 text-lg font-semibold">{e.title}</h3>
            <p className="mt-1 line-clamp-2 min-h-[2.5rem] text-sm text-muted-foreground">
              {e.description || 'No description yet.'}
            </p>
            <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Images className="h-3.5 w-3.5" /> {e.files.length} image{e.files.length === 1 ? '' : 's'}
              </span>
              <span>Updated {timeAgo(e.updatedAt)}</span>
            </div>
          </div>
        </GlassCard>
      </Link>
      {isOwner && (
        <button
          aria-label={`Delete ${e.title}`}
          onClick={(ev) => {
            ev.preventDefault();
            onDelete(e);
          }}
          className="absolute right-3 top-3 z-10 rounded-xl border border-border bg-card/95 p-2 text-foreground opacity-100 backdrop-blur-md lg:opacity-0 transition hover:border-rose-400/50 hover:text-rose-800 focus:opacity-100 group-hover:opacity-100"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </motion.div>
  );
}
