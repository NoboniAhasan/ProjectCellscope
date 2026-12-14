import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { Badge } from '../../components/ui/Badge';
import { ARCH_NODES } from '../../data/project';
import { api } from '../../services/api';
import { cn } from '../../lib/cn';

type Key = keyof typeof ARCH_NODES;
const STATUS = { built: ['green', 'Built'], prototype: ['violet', 'Prototype in browser'], planned: ['amber', 'Planned'] } as const;

function Flow({ label, vertical = true }: { label?: string; vertical?: boolean }) {
  return (
    <div className={cn('relative flex items-center justify-center', vertical ? 'h-16' : 'w-16')}>
      <div className={cn('rounded-full bg-gradient-to-b from-cyan-400/60 to-violet-500/60', vertical ? 'h-full w-0.5' : 'h-0.5 w-full')} />
      {[0, 1, 2].map((i) => (
        <motion.span key={i} className="absolute h-2 w-2 rounded-full bg-cyan-300" animate={vertical ? { y: [-28, 28], opacity: [0, 1, 0] } : { x: [-28, 28], opacity: [0, 1, 0] }} transition={{ duration: 1.8, repeat: Infinity, delay: i * 0.6, ease: 'linear' }} />
      ))}
      {label && <span className="glass-pill absolute left-1/2 ml-4 px-2.5 py-0.5 font-mono text-[11px] text-foreground">{label}</span>}
    </div>
  );
}

/** Interactive version of the proposal's system architecture diagram. */
export function ArchitectureMap() {
  const [sel, setSel] = useState<Key>('frontend');
  const health = useQuery({ queryKey: ['health'], queryFn: () => api.health(), retry: false });
  const live = health.data?.mode === 'live' && health.data.ok;

  const Node = ({ k, className }: { k: Key; className?: string }) => {
    const n = ARCH_NODES[k];
    const active = sel === k;
    const status = k === 'backend' && live ? (['green', 'Connected'] as const) : STATUS[n.status];
    return (
      <button onClick={() => setSel(k)} aria-pressed={active} className={cn('relative w-full rounded-2xl border p-4 text-left transition-all duration-300', active ? 'border-cyan-300/60 bg-cyan-400/10 -translate-y-0.5' : 'border-border bg-muted hover:border-border', className)}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-display text-lg font-semibold text-foreground">{n.title}</p>
            <p className="text-xs text-muted-foreground">{n.sub}</p>
          </div>
          <Badge tone={status[0]}>{status[1]}</Badge>
        </div>
        <p className="mt-2 text-[11px] leading-snug text-muted-foreground">{n.items.join(' · ')}</p>
      </button>
    );
  };

  const n = ARCH_NODES[sel];
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.3fr_1fr]">
      <div>
        <Node k="frontend" />
        <Flow label="REST API / HTTP" />
        <Node k="backend" />
        <div className="relative my-1 grid grid-cols-3 gap-3 pt-0">
          {[0, 1, 2].map((i) => <div key={i} className="flex justify-center"><Flow /></div>)}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Node k="database" />
          <Node k="cv" />
          <Node k="ai" />
        </div>
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={sel} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="glass rounded-3xl p-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan-800">{n.sub}</p>
          <h3 className="mt-1 font-display text-2xl font-semibold">{n.title}</h3>
          <p className="mt-3 text-sm leading-relaxed text-foreground/85">{n.note}</p>
          <ul className="mt-4 space-y-2">
            {n.items.map((it) => (
              <li key={it} className="flex items-center gap-2.5 text-sm text-foreground/85">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-300" /> {it}
              </li>
            ))}
          </ul>
          {sel === 'backend' && (
            <p className="mt-5 rounded-xl border border-border bg-muted px-3.5 py-2.5 text-xs text-muted-foreground">
              Live status: <b className={live ? 'text-emerald-800' : 'text-amber-800'}>{live ? 'connected' : 'not connected (demo mode)'}</b>. Set <code className="text-cyan-800">VITE_USE_MOCK=false</code> to switch the UI to the real API.
            </p>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
