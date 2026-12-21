import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Play, Zap, BarChart3, Settings, FlaskConical, ArrowRight } from 'lucide-react';
import { GlassCard } from '../../components/ui/GlassCard';
import { Button, buttonVariants } from '../../components/ui/Button';
import { USE_MOCK, api } from '../../services/api';
import { toast } from 'sonner';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { errorMessage } from '../../services/errors';

interface QuickAction {
  icon: React.ReactNode;
  title: string;
  description: string;
  href?: string;
  onClick?: () => void;
  variant?: 'primary' | 'glass' | 'ghost';
  badge?: string;
  badgeColor?: 'cyan' | 'amber' | 'emerald' | 'purple';
  disabled?: boolean;
  loading?: boolean;
}

export function QuickActions({ experiments }: { experiments: any[] }) {
  const qc = useQueryClient();
  const hasExperiments = experiments.length > 0;
  const firstExp = experiments[0];

  const sampleMutation = useMutation({
    mutationFn: () => api.loadSampleData(),
    onSuccess: (n) => {
      qc.invalidateQueries();
      toast.success(n ? `Loaded ${n} sample experiment${n > 1 ? 's' : ''}` : 'Sample experiments are already loaded');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const actions: QuickAction[] = [
    {
      icon: <Plus className="h-5 w-5" strokeWidth={1.5} />,
      title: 'New Experiment',
      description: 'Create a new experiment to organize your microscopy images',
      href: '/experiments?new=1',
      variant: 'primary',
      badge: 'Start here',
      badgeColor: 'emerald',
    },
    {
      icon: <FlaskConical className="h-5 w-5" strokeWidth={1.5} />,
      title: 'Pipeline Lab',
      description: 'Explore the 9-step analysis pipeline with live parameter controls',
      href: '/lab',
      variant: 'glass',
      badge: 'Interactive',
      badgeColor: 'cyan',
    },
    {
      icon: <Play className="h-5 w-5" strokeWidth={1.5} />,
      title: 'Run Analysis',
      description: hasExperiments
        ? `Analyze images in "${firstExp?.title}"`
        : 'Create an experiment first to run analysis',
      href: hasExperiments ? `/experiments/${firstExp?.id}` : '/experiments?new=1',
      variant: 'glass',
      badge: hasExperiments ? 'Ready' : 'Requires experiment',
      badgeColor: hasExperiments ? 'emerald' : 'amber',
      disabled: !hasExperiments,
    },
    {
      icon: <BarChart3 className="h-5 w-5" strokeWidth={1.5} />,
      title: 'Compare Results',
      description: 'Compare multiple analysis versions side by side',
      href: '/compare',
      variant: 'glass',
      badge: 'Version diff',
      badgeColor: 'purple',
      disabled: !hasExperiments,
    },
    {
      icon: <Zap className="h-5 w-5" strokeWidth={1.5} />,
      title: 'Load Sample Data',
      description: 'Try CellScope with 3 pre-configured experiments',
      onClick: () => sampleMutation.mutate(),
      variant: 'ghost',
      badge: 'Demo',
      badgeColor: 'cyan',
      loading: sampleMutation.isPending,
      disabled: USE_MOCK === false,
    },
    {
      icon: <Settings className="h-5 w-5" strokeWidth={1.5} />,
      title: 'AI Assistant Settings',
      description: 'Configure Gemini or OpenRouter for bilingual explanations',
      href: '/settings',
      variant: 'ghost',
      badge: 'Optional',
      badgeColor: 'amber',
    },
  ];

  return (
    <GlassCard className="p-5" spotlight={false}>
      <h3 className="font-display text-lg font-semibold mb-5">Quick Actions</h3>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {actions.map((action, i) => (
          <motion.div
            key={action.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06, duration: 0.4 }}
          >
            <ActionCard action={action} />
          </motion.div>
        ))}
      </div>
    </GlassCard>
  );
}

function ActionCard({ action }: { action: QuickAction }) {
  const Icon = action.icon;

  const handleClick = (e: React.MouseEvent) => {
    if (action.onClick) {
      e.preventDefault();
      action.onClick();
    }
  };

  const content = (
    <div className="relative h-full flex flex-col p-5 rounded-xl border border-border bg-card/50 transition-all hover:border-primary/30 hover:bg-card hover:shadow-lg">
      <div className="flex items-start justify-between gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          {Icon}
        </div>
        {action.badge && (
          <span className="shrink-0 mt-0.5">
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${getBadgeStyle(action.badgeColor)}`}>
              {action.badge}
            </span>
          </span>
        )}
      </div>
      <div className="mt-4 flex-1">
        <h4 className="font-semibold text-foreground">{action.title}</h4>
        <p className="mt-1.5 text-sm text-muted-foreground line-clamp-2">{action.description}</p>
      </div>
      {action.href ? (
        <Link
          to={action.href}
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary/80"
          onClick={handleClick}
        >
          Get started <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      ) : (
        <Button
          variant={action.variant || 'glass'}
          size="sm"
          className="mt-4 w-full"
          onClick={handleClick}
          disabled={action.disabled || action.loading}
          loading={action.loading}
        >
          {action.loading ? 'Loading...' : 'Get started'}
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );

  if (action.href) {
    return <Link to={action.href} onClick={handleClick}>{content}</Link>;
  }
  return <div onClick={handleClick}>{content}</div>;
}

function getBadgeStyle(color?: string) {
  switch (color) {
    case 'cyan':
      return 'bg-cyan-500/10 text-cyan-700 border-cyan-500/20';
    case 'amber':
      return 'bg-amber-500/10 text-amber-700 border-amber-500/20';
    case 'emerald':
      return 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20';
    case 'purple':
      return 'bg-purple-500/10 text-purple-700 border-purple-500/20';
    default:
      return 'bg-muted text-muted-foreground border-border';
  }
}