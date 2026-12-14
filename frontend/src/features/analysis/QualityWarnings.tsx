import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Info, TriangleAlert } from 'lucide-react';
import type { QualityWarning } from '../../types';
import { Skeleton } from '../../components/ui/Feedback';

export function QualityWarnings({
  warnings,
  loading,
  emptyText = 'No quality warnings — this looks like a good match.',
}: {
  warnings?: QualityWarning[];
  loading?: boolean;
  emptyText?: string;
}) {
  if (loading) return <Skeleton className="h-16" />;
  if (!warnings?.length) {
    return (
      <p className="flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.07] px-3.5 py-3 text-sm text-emerald-800">
        <CheckCircle2 className="h-4 w-4 shrink-0" /> {emptyText}
      </p>
    );
  }
  return (
    <ul className="space-y-2.5">
      <AnimatePresence>
        {warnings.map((w) => (
          <motion.li
            key={w.code}
            initial={{ opacity: 0, x: -14 }}
            animate={{ opacity: 1, x: 0 }}
            className={`flex gap-3 rounded-xl border px-3.5 py-3 text-sm ${
              w.severity === 'warning'
                ? 'border-amber-300/25 bg-amber-400/[0.08] text-amber-800'
                : 'border-sky-300/25 bg-sky-400/[0.08] text-sky-800'
            }`}
          >
            {w.severity === 'warning' ? <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" /> : <Info className="mt-0.5 h-4 w-4 shrink-0" />}
            <div>
              <p className="font-medium">{w.message}</p>
              <p className="mt-0.5 text-[13px] opacity-80">Suggestion: {w.suggestion}</p>
            </div>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
