import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Loader2, ShieldAlert } from 'lucide-react';
import { cn } from '../../lib/cn';
import { Button } from './Button';
import { GlassCard } from './GlassCard';

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} />;
}

export function FullSpinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-muted-foreground">
      <div className="relative">
        <div className="absolute inset-0 animate-pulseGlow rounded-full bg-primary/20 blur-xl" />
        <Loader2 className="relative h-9 w-9 animate-spin text-primary" />
      </div>
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn('glass flex flex-col items-center px-6 py-14 text-center', className)}
    >
      <div className="feature-icon mb-5 size-14">
        {icon}
      </div>
      <h3 className="text-lg font-semibold">{title}</h3>
      {description && <p className="mt-1.5 max-w-md text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
    </motion.div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <GlassCard className="flex flex-col items-center gap-3 px-6 py-10 text-center" spotlight={false}>
      <AlertTriangle className="h-8 w-8 text-rose-800" />
      <p role="alert" className="max-w-md text-sm text-foreground/85">{message}</p>
      {onRetry && (
        <Button size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </GlassCard>
  );
}

export function AccessDenied({ message }: { message?: string }) {
  return (
    <EmptyState
      icon={<ShieldAlert className="h-8 w-8 text-rose-800" />}
      title="Access denied"
      description={message ?? 'You do not have permission to view this page.'}
    />
  );
}
