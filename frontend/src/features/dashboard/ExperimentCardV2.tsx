import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FlaskConical, Image, Trash2, TrendingUp, Clock, CheckCircle2, AlertTriangle } from 'lucide-react';
import { MediaImage } from '../../components/ui/MediaImage';
import { Badge } from '../../components/ui/Badge';
import { GlassCard } from '../../components/ui/GlassCard';
import { ProgressRing } from './ProgressRing';
import { MiniChart } from './MiniChart';
import { timeAgo } from '../../lib/format';
import { ReviewStatusBadge } from './ExperimentCard';
import type { Experiment } from '../../types';
import { cn } from '../../lib/cn';

interface ExperimentCardProps {
  experiment: Experiment;
  index: number;
  onDelete: (e: Experiment) => void;
  runs?: any[];
}

export function ExperimentCard({ experiment: e, index, onDelete, runs = [] }: ExperimentCardProps) {
  const thumb = e.files[0]?.originalUrl;
  const expRuns = runs.filter((r: any) => r.experimentId === e.id);
  const latestRun = expRuns.length ? expRuns[expRuns.length - 1] : null;
  const totalObjects = expRuns.reduce((s: number, r: any) => s + (r.objectCount || 0), 0);
  const objectTrend = expRuns.length > 1
    ? expRuns[expRuns.length - 1].objectCount - expRuns[expRuns.length - 2].objectCount
    : 0;

  const qualityScore = latestRun?.pipeline?.validation
    ? latestRun.pipeline.validation.filter((v: any) => v.status === 'pass').length / latestRun.pipeline.validation.length * 100
    : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 26 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 8) * 0.06, duration: 0.5 }}
      whileHover={{ y: -8, boxShadow: '0 20px 40px -20px hsl(var(--primary) / 0.15)' }}
      className="group relative"
    >
      <Link to={`/experiments/${e.id}`} className="block">
        <GlassCard className="overflow-hidden group-hover:shadow-xl transition-all duration-300" spotlight={false}>
          <div className="relative h-48 overflow-hidden bg-background">
            {thumb ? (
              <MediaImage
                src={thumb}
                alt=""
                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
            ) : (
              <div className="flex h-full items-center justify-center bg-[var(--sage)]">
                <FlaskConical className="h-12 w-12 text-foreground/30" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
            
            <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <ReviewStatusBadge status={e.reviewStatus} />
                {e.latestRunId && <Badge tone="cyan" className="text-xs">Analysed</Badge>}
                {e.isDemo && <Badge tone="amber" className="text-xs">Demo</Badge>}
              </div>
              {qualityScore !== null && (
                <QualityBadge score={qualityScore} />
              )}
            </div>

            <div className="absolute bottom-3 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-white/90 text-xs">
                <Image className="h-3.5 w-3.5" /> {e.files.length} image{e.files.length === 1 ? '' : 's'}
              </div>
              <div className="flex items-center gap-1.5 text-white/90 text-xs">
                <Clock className="h-3.5 w-3.5" /> Updated {timeAgo(e.updatedAt)}
              </div>
            </div>
          </div>

          <div className="p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h3 className="line-clamp-1 text-lg font-semibold">{e.title}</h3>
                {e.sampleReference && (
                  <p className="mt-1 text-xs text-muted-foreground font-mono">{e.sampleReference}</p>
                )}
              </div>
              {latestRun && (
                <div className="shrink-0 flex flex-col items-end gap-1 text-right">
                  <span className="text-2xl font-bold tabular-nums text-foreground">{latestRun.objectCount}</span>
                  <span className="text-xs text-muted-foreground">candidate cells</span>
                  {objectTrend !== 0 && (
                    <span className={cn('flex items-center gap-0.5 text-xs font-medium', objectTrend > 0 ? 'text-emerald-600' : 'text-rose-600')}>
                      <TrendingUp className="h-3 w-3" style={{ transform: objectTrend > 0 ? 'rotate(0deg)' : 'rotate(180deg)' }} />
                      {Math.abs(objectTrend)}
                    </span>
                  )}
                </div>
              )}
            </div>

            <p className="line-clamp-2 min-h-[2.5rem] text-sm text-muted-foreground">
              {e.description || 'No description yet.'}
            </p>

            {latestRun && (
              <div className="pt-2 border-t border-border">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-muted-foreground">Analysis Progress</span>
                      <span className="font-medium text-foreground">{Math.round(latestRun.pipeline?.stages?.length ? 100 : 0)}%</span>
                    </div>
                    <ProgressRing
                      value={latestRun.pipeline?.stages?.length ? 100 : 0}
                      size={48}
                      strokeWidth={4}
                      showLabel={false}
                    />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-muted-foreground">Quality Score</span>
                      <span className="font-medium text-foreground">{qualityScore !== null ? Math.round(qualityScore) : '—'}%</span>
                    </div>
                    <ProgressRing
                      value={qualityScore || 0}
                      size={48}
                      strokeWidth={4}
                      showLabel={false}
                      color={qualityScore !== null ? (qualityScore >= 80 ? 'emerald' : qualityScore >= 60 ? 'amber' : 'rose') : 'muted'}
                    />
                  </div>
                  <div className="flex-1 min-w-[80px]">
                    <MiniChart
                      data={expRuns.map((r: any) => r.objectCount || 0)}
                      color="primary"
                      className="h-20 w-full"
                    />
                    <p className="mt-1 text-[10px] text-muted-foreground text-center">Object count trend</p>
                  </div>
                </div>
              </div>
            )}

            {!latestRun && e.files.length > 0 && (
              <div className="pt-2 border-t border-border">
                <Link
                  to={`/experiments/${e.id}`}
                  className="w-full flex items-center justify-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-4 py-2.5 text-sm font-medium text-primary hover:bg-primary/10 transition-colors"
                >
                  <Play className="h-4 w-4" />
                  Run Analysis
                </Link>
              </div>
            )}
          </div>
        </GlassCard>
      </Link>

      <button
        aria-label={`Delete ${e.title}`}
        onClick={(ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          onDelete(e);
        }}
        className="absolute right-3 top-3 z-10 rounded-xl border border-border bg-card/95 p-2 text-foreground opacity-0 backdrop-blur-md transition-all group-hover:opacity-100 hover:border-rose-400/50 hover:text-rose-800 hover:bg-rose-50 focus:opacity-100"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </motion.div>
  );
}

function QualityBadge({ score }: { score: number }) {
  const getColor = (s: number) => {
    if (s >= 80) return 'emerald';
    if (s >= 60) return 'amber';
    return 'rose';
  };

  const color = getColor(score);
  const label = score >= 80 ? 'Excellent' : score >= 60 ? 'Good' : 'Needs review';

  return (
    <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-medium ${getBadgeStyle(color)}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label} {Math.round(score)}%
    </span>
  );
}

function getBadgeStyle(color: string) {
  switch (color) {
    case 'emerald':
      return 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20';
    case 'amber':
      return 'bg-amber-500/10 text-amber-700 border-amber-500/20';
    case 'rose':
      return 'bg-rose-500/10 text-rose-700 border-rose-500/20';
    default:
      return 'bg-muted text-muted-foreground border-border';
  }
}

import { Play } from 'lucide-react';