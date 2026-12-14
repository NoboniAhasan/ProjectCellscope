import { NavLink } from 'react-router-dom';
import { useRef } from 'react';
import { LayoutGroup, motion } from 'framer-motion';
import * as Dialog from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, FileText, FlaskConical, GitCompareArrows, Keyboard, LayoutDashboard, MessagesSquare, Workflow, X } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useAssignedReviews } from '../../hooks/queries';
import { USE_MOCK, api } from '../../services/api';
import { cn } from '../../lib/cn';
import { ConnectionChip } from './ConnectionChip';
import { Logo } from './Logo';

interface Item {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: number;
}

export function Sidebar({ open, onClose, onShortcuts }: { open: boolean; onClose: () => void; onShortcuts: () => void }) {
  const previousFocus = useRef<HTMLElement | null>(null);
  const { user } = useAuth();
  const reviews = useAssignedReviews();
  const exps = useQuery({ queryKey: ['experiments', ''], queryFn: () => api.listExperiments({ search: '' }), enabled: user?.role === 'researcher' });
  if (!user) return null;
  const pending = (reviews.data ?? []).filter((r) => r.status === 'pending').length;

  const groups: Array<{ title: string; items: Item[] }> =
    user.role === 'researcher'
      ? [
          {
            title: 'Workspace',
            items: [
              { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
              { to: '/experiments', label: 'Experiments', icon: FlaskConical, badge: exps.data?.length },
              { to: '/compare', label: 'Compare', icon: GitCompareArrows },
              { to: '/reports', label: 'Reports', icon: FileText },
              { to: '/reviews', label: 'Reviews', icon: MessagesSquare, badge: pending || undefined },
            ],
          },
          { title: 'Explore', items: [{ to: '/lab', label: 'Pipeline Lab', icon: Workflow }, { to: '/project', label: 'Project hub', icon: BookOpen }] },
        ]
      : [
          { title: 'Workspace', items: [{ to: '/reviews', label: 'Assigned reviews', icon: MessagesSquare, badge: pending || undefined }] },
          { title: 'Explore', items: [{ to: '/lab', label: 'Pipeline Lab', icon: Workflow }, { to: '/project', label: 'Project hub', icon: BookOpen }] },
        ];

  const body = (
    <div className="flex h-full flex-col p-4">
      <div className="flex items-center justify-between px-2 pb-7 pt-1">
        <Logo to={user.role === 'reviewer' ? '/reviews' : '/dashboard'} />
        <button onClick={onClose} aria-label="Close menu" className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground lg:hidden">
          <X className="h-4 w-4" />
        </button>
      </div>
      <nav aria-label="Workspace navigation" className="flex-1 space-y-6 overflow-y-auto">
        {groups.map((g) => (
          <div key={g.title}>
            <p className="mb-2 px-3 eyebrow text-muted-foreground">{g.title}</p>
            <ul className="space-y-1">
              {g.items.map((it) => (
                <li key={it.to}>
                  <NavLink to={it.to} onClick={onClose} className="group relative block rounded-full px-3 py-2.5 text-sm font-medium transition-colors hover:bg-muted">
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <motion.span layoutId="side-pill" className="absolute inset-0 rounded-full border border-primary/10 bg-[var(--sage)]" transition={{ type: 'spring', damping: 28, stiffness: 340 }} />
                        )}
                        <span className={cn('relative flex items-center gap-3 transition-colors', isActive ? 'text-foreground' : 'text-muted-foreground group-hover:text-foreground')}>
                          <it.icon className={cn('h-[18px] w-[18px]', isActive && 'text-primary')} />
                          {it.label}
                          {it.badge ? <span className="ml-auto rounded-full bg-card px-2 py-0.5 text-[11px] tabular-nums text-foreground">{it.badge}</span> : null}
                        </span>
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="mt-4 space-y-3">
        <ConnectionChip variant="card" />
        <button onClick={() => { onClose(); onShortcuts(); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground">
          <Keyboard className="h-4 w-4" /> Keyboard shortcuts <span className="kbd ml-auto">?</span>
        </button>
        {USE_MOCK && <button
          onClick={async () => {
            if (!window.confirm('Reset all demo data in this browser? Experiments, images and reviews will be erased.')) return;
            await api.resetDemoData();
            window.location.assign('/');
          }}
          className="w-full rounded-xl px-3 py-2 text-left text-xs text-muted-foreground transition hover:bg-rose-500/10 hover:text-rose-800"
        >
          Reset demo data…
        </button>}
      </div>
    </div>
  );

  return (
    <>
      <aside className="fixed bottom-3 left-3 top-3 z-30 hidden w-[14.25rem] rounded-[1.65rem] border border-border bg-card lg:block">
        <LayoutGroup id="desktop-sidebar">{body}</LayoutGroup>
      </aside>
      <Dialog.Root open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay fixed inset-0 z-[45] bg-black/70 backdrop-blur-sm lg:hidden" />
          <Dialog.Content
            aria-describedby={undefined}
            onOpenAutoFocus={() => { previousFocus.current = document.activeElement as HTMLElement | null; }}
            onCloseAutoFocus={(event) => { event.preventDefault(); previousFocus.current?.focus(); }}
            className="mobile-nav fixed inset-y-0 left-0 z-[46] w-64 max-w-[85vw] rounded-r-[1.65rem] border-r border-border bg-card lg:hidden"
          >
            <Dialog.Title className="sr-only">Workspace menu</Dialog.Title>
            <LayoutGroup id="mobile-sidebar">{body}</LayoutGroup>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
