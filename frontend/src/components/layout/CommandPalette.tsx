import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, CornerDownLeft, FileText, FlaskConical, GitCompareArrows, Keyboard, LayoutDashboard, LogOut, MessagesSquare, Plus, Search, Sparkles, Workflow } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../hooks/useAuth';
import { USE_MOCK, api } from '../../services/api';
import { errorMessage } from '../../services/errors';
import { cn } from '../../lib/cn';

interface Cmd {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: typeof Search;
  run: () => void;
}

export function CommandPalette({ open, onClose, onShortcuts }: { open: boolean; onClose: () => void; onShortcuts: () => void }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const researcher = user?.role === 'researcher';
  const exps = useQuery({ queryKey: ['experiments', ''], queryFn: () => api.listExperiments({ search: '' }), enabled: open && researcher });
  const sample = useMutation({
    mutationFn: () => api.loadSampleData(),
    onSuccess: (n) => {
      qc.invalidateQueries();
      toast.success(n ? `Loaded ${n} sample experiment${n > 1 ? 's' : ''}` : 'Sample experiments are already loaded');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const cmds = useMemo<Cmd[]>(() => {
    const go = (to: string) => () => navigate(to);
    const list: Cmd[] = [];
    if (researcher) {
      list.push(
        { id: 'dash', group: 'Navigate', label: 'Dashboard', icon: LayoutDashboard, run: go('/dashboard') },
        { id: 'exps', group: 'Navigate', label: 'Experiments', icon: FlaskConical, run: go('/experiments') },
        { id: 'cmp', group: 'Navigate', label: 'Compare analyses', icon: GitCompareArrows, run: go('/compare') },
        { id: 'rep', group: 'Navigate', label: 'Reports & exports', icon: FileText, run: go('/reports') },
      );
    }
    list.push(
      { id: 'rev', group: 'Navigate', label: 'Reviews', icon: MessagesSquare, run: go('/reviews') },
      { id: 'lab', group: 'Navigate', label: 'Pipeline Lab', hint: 'see all 9 processing steps', icon: Workflow, run: go('/lab') },
      { id: 'proj', group: 'Navigate', label: 'Project hub', hint: 'problem, architecture, roadmap, team', icon: BookOpen, run: go('/project') },
    );
    if (researcher) {
      list.push(
        { id: 'new', group: 'Actions', label: 'New experiment', icon: Plus, run: go('/experiments?new=1') },
      );
      if (USE_MOCK) list.push({ id: 'sample', group: 'Actions', label: 'Load sample data', hint: 'three demo experiments', icon: Sparkles, run: () => sample.mutate() });
      (exps.data ?? []).forEach((e) => list.push({ id: `e${e.id}`, group: 'Experiments', label: e.title, hint: e.sampleReference, icon: FlaskConical, run: go(`/experiments/${e.id}`) }));
    }
    list.push(
      { id: 'keys', group: 'Actions', label: 'Keyboard shortcuts', icon: Keyboard, run: onShortcuts },
      { id: 'out', group: 'Actions', label: 'Log out', icon: LogOut, run: () => { logout(); navigate('/'); } },
    );
    return list;
  }, [researcher, exps.data, navigate, sample, onShortcuts, logout]);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? cmds.filter((c) => `${c.label} ${c.hint ?? ''} ${c.group}`.toLowerCase().includes(s)) : cmds;
  }, [cmds, q]);

  useEffect(() => {
    if (open) {
      setQ('');
      setActive(0);
      setTimeout(() => input.current?.focus(), 30);
    }
  }, [open]);
  useEffect(() => setActive(0), [q]);

  const run = (c?: Cmd) => {
    if (!c) return;
    onClose();
    setTimeout(c.run, 0);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(results.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      run(results[active]);
    } else if (e.key === 'Escape') onClose();
  };

  let lastGroup = '';
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[14vh]">
          <motion.div className="absolute inset-0 bg-ink-950/70 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div role="dialog" aria-label="Command palette" initial={{ opacity: 0, y: -18, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10, scale: 0.98 }} transition={{ type: 'spring', damping: 28, stiffness: 360 }} className="glass-strong gradient-border relative w-full max-w-xl overflow-hidden !rounded-3xl">
            <div className="flex items-center gap-3 border-b border-border px-5">
              <Search className="h-5 w-5 text-cyan-800" />
              <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} placeholder="Search pages, experiments and actions…" aria-label="Search commands" className="w-full bg-transparent py-4 text-base text-foreground placeholder-slate-500 outline-none" />
              <span className="kbd">Esc</span>
            </div>
            <ul className="max-h-[22rem] overflow-y-auto p-2" role="listbox">
              {results.length === 0 && <li className="px-4 py-10 text-center text-sm text-muted-foreground">Nothing matches “{q}”.</li>}
              {results.map((c, i) => {
                const header = c.group !== lastGroup;
                lastGroup = c.group;
                return (
                  <li key={c.id}>
                    {header && <p className="px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">{c.group}</p>}
                    <button role="option" aria-selected={i === active} onMouseEnter={() => setActive(i)} onClick={() => run(c)} className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors', i === active ? 'bg-muted text-foreground' : 'text-foreground/85')}>
                      <c.icon className={cn('h-4 w-4', i === active ? 'text-cyan-800' : 'text-muted-foreground')} />
                      <span className="flex-1 truncate">{c.label}</span>
                      {c.hint && <span className="hidden truncate text-xs text-muted-foreground sm:inline">{c.hint}</span>}
                      {i === active && <CornerDownLeft className="h-3.5 w-3.5 text-muted-foreground" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
