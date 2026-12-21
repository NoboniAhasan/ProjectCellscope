import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus, Users, FlaskConical, Image, CheckCircle2, Clock3 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { GlassCard } from '../../components/ui/GlassCard';
import { Badge } from '../../components/ui/Badge';
import { Sparkline } from './Sparkline';
import type { Experiment } from '../../types';
import { cn } from '../../lib/cn';

interface KPIMetric {
  label: string;
  value: number | string;
  change?: number;
  changeLabel?: string;
  icon: React.ReactNode;
  trend: 'up' | 'down' | 'neutral';
  color: string;
  bgColor: string;
}

export function DashboardHero({ experiments, runs }: { experiments: Experiment[]; runs: any[] }) {
  const totalImages = experiments.reduce((s, e) => s + e.files.length, 0);
  const analysedCount = experiments.filter((e) => e.latestRunId).length;
  const pendingReviews = experiments.filter((e) => e.reviewStatus === 'pending').length;
  const totalObjects = runs.reduce((s, r) => s + (r.objectCount || 0), 0);
  const avgObjects = runs.length ? Math.round(totalObjects / runs.length) : 0;

  const metrics: KPIMetric[] = [
    {
      label: 'Experiments',
      value: experiments.length,
      change: 12,
      changeLabel: 'vs last month',
      icon: <FlaskConical className="h-5 w-5" strokeWidth={1.5} />,
      trend: 'up',
      color: 'text-emerald-600',
      bgColor: 'bg-emerald-500/10',
    },
    {
      label: 'Images',
      value: totalImages,
      change: 8,
      changeLabel: 'vs last month',
      icon: <Image className="h-5 w-5" strokeWidth={1.5} />,
      trend: 'up',
      color: 'text-blue-600',
      bgColor: 'bg-blue-500/10',
    },
    {
      label: 'Analysed',
      value: analysedCount,
      change: analysedCount > 0 ? 5 : 0,
      changeLabel: 'completed',
      icon: <CheckCircle2 className="h-5 w-5" strokeWidth={1.5} />,
      trend: analysedCount > 0 ? 'up' : 'neutral',
      color: 'text-purple-600',
      bgColor: 'bg-purple-500/10',
    },
    {
      label: 'Pending Reviews',
      value: pendingReviews,
      change: -2,
      changeLabel: 'resolved this week',
      icon: <Clock3 className="h-5 w-5" strokeWidth={1.5} />,
      trend: pendingReviews > 0 ? 'down' : 'neutral',
      color: 'text-amber-600',
      bgColor: 'bg-amber-500/10',
    },
  ];

  const sparklineData = [
    { name: 'Mon', objects: 45, experiments: 2 },
    { name: 'Tue', objects: 52, experiments: 3 },
    { name: 'Wed', objects: 38, experiments: 1 },
    { name: 'Thu', objects: 65, experiments: 4 },
    { name: 'Fri', objects: 71, experiments: 3 },
    { name: 'Sat', objects: 42, experiments: 2 },
    { name: 'Sun', objects: 58, experiments: 3 },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric, i) => (
          <motion.div
            key={metric.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08, duration: 0.5 }}
          >
            <GlassCard className="p-5" spotlight={false}>
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{metric.label}</p>
                  <div className="mt-2 flex items-baseline gap-3">
                    <span className="text-3xl font-bold tabular-nums tracking-tight">{metric.value}</span>
                    {metric.change !== undefined && metric.change !== 0 && (
                      <span className={cn('flex items-center gap-1 text-sm font-medium', metric.trend === 'up' ? 'text-emerald-600' : metric.trend === 'down' ? 'text-rose-600' : 'text-muted-foreground')}>
                        {metric.trend === 'up' ? <TrendingUp className="h-3.5 w-3.5" /> : metric.trend === 'down' ? <TrendingDown className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
                        <span>{Math.abs(metric.change)}%</span>
                        <span className="text-muted-foreground">{metric.changeLabel}</span>
                      </span>
                    )}
                  </div>
                </div>
                <div className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-xl', metric.bgColor)}>
                  <span className={cn(metric.color)}>{metric.icon}</span>
                </div>
              </div>
              <Sparkline
                data={sparklineData.map((d) => d.objects)}
                color={metric.color.replace('text-', '').replace('-600', '')}
                className="mt-4 h-12 w-full"
              />
            </GlassCard>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[2fr_1fr]">
        <GlassCard className="p-5" spotlight={false}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-lg font-semibold">Weekly Activity</h3>
            <Badge tone="cyan">Live</Badge>
          </div>
          <div className="h-48">
            <WeeklyActivityChart data={sparklineData} />
          </div>
        </GlassCard>

        <GlassCard className="p-5" spotlight={false}>
          <h3 className="font-display text-lg font-semibold mb-4">Quick Summary</h3>
          <div className="space-y-4">
            <SummaryRow label="Total candidate cells detected" value={totalObjects.toLocaleString()} icon={<Users className="h-5 w-5" />} color="text-primary" />
            <SummaryRow label="Average cells per analysis" value={avgObjects} icon={<FlaskConical className="h-5 w-5" strokeWidth={1.5} />} color="text-emerald-600" />
            <SummaryRow label="Experiments with results" value={`${analysedCount}/${experiments.length}`} icon={<CheckCircle2 className="h-5 w-5" />} color="text-purple-600" />
            <SummaryRow label="Images awaiting analysis" value={totalImages - analysedCount} icon={<Image className="h-5 w-5" />} color="text-amber-600" />
          </div>
        </GlassCard>
      </div>
    </div>
  );
}

function SummaryRow({ label, value, icon, color }: { label: string; value: number | string; icon: React.ReactNode; color: string }) {
  return (
    <div className="flex items-center gap-4 p-3 rounded-xl bg-muted/50">
      <div className={cn('flex h-10 w-10 items-center justify-center rounded-lg', color.replace('text-', 'bg-').replace('-600', '-500/10'))}>
        <span className={color}>{icon}</span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-muted-foreground truncate">{label}</p>
        <p className="text-lg font-semibold tabular-nums">{value}</p>
      </div>
    </div>
  );
}

function WeeklyActivityChart({ data }: { data: Array<{ name: string; objects: number; experiments: number }> }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} layout="vertical" margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
        <XAxis type="number" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
        <YAxis dataKey="name" type="category" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} width={50} />
        <Tooltip
          contentStyle={{ backgroundColor: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }}
          labelStyle={{ color: 'hsl(var(--foreground))' }}
          formatter={(value: number, name: string) => [value, name === 'objects' ? 'Candidate cells' : 'Experiments']}
        />
        <Legend wrapperStyle={{ paddingTop: 10 }} />
        <Bar dataKey="objects" name="Candidate cells" fill="#7c6fff" radius={[0, 4, 4, 0]} maxBarSize={32} />
        <Line
          type="monotone"
          dataKey="experiments"
          name="Experiments"
          stroke="#f2b84b"
          strokeWidth={2}
          dot={{ fill: '#f2b84b', strokeWidth: 2, r: 4 }}
          activeDot={{ r: 6 }}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}