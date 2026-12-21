import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { KeyRound, Settings2 } from 'lucide-react';
import { api, getAiSettings, USE_MOCK } from '../../services/api';
import { cn } from '../../lib/cn';
import { AiSettingsModal, hasAiOverride } from './AiSettingsModal';

function readOverrideFlag(): boolean {
  try {
    return hasAiOverride(getAiSettings());
  } catch {
    return false;
  }
}

/** Shows whether the UI is on the in-browser demo layer or talking to the real backend. */
export function ConnectionChip({ variant = 'pill' }: { variant?: 'pill' | 'card' }) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [overrideActive, setOverrideActive] = useState<boolean>(readOverrideFlag);
  const q = useQuery({ queryKey: ['health'], queryFn: () => api.health(), refetchInterval: 20_000, retry: false });
  const h = q.data;
  const state = q.isError || (h && !h.ok) ? 'offline' : h?.mode === 'live' ? 'live' : h ? 'demo' : 'loading';
  const meta = {
    loading: { dot: 'bg-muted-foreground', label: 'Connecting', text: 'Checking connection status' },
    demo: { dot: 'bg-amber-300', label: 'Demo mode', text: 'In-browser data · backend not connected' },
    live: { dot: 'bg-emerald-300', label: 'Live API', text: h?.message ?? 'Connected to the CellScope backend' },
    offline: { dot: 'bg-rose-400', label: 'API offline', text: 'Cannot reach the backend — check it is running' },
  }[state];

  const openModal = () => {
    setOverrideActive(readOverrideFlag());
    setSettingsOpen(true);
  };

  if (variant === 'card') {
    return (
      <>
        <div className="rounded-xl border border-border bg-muted p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <span className={cn('size-2 shrink-0 rounded-full', meta.dot)} />
              {meta.label}
              {h?.version && <span className="font-normal text-muted-foreground">v{h.version}</span>}
            </p>
            {!USE_MOCK && (
              <button
                type="button"
                aria-label="Configure AI providers"
                title="Configure AI providers"
                onClick={openModal}
                className="flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-medium text-muted-foreground transition hover:bg-background hover:text-foreground"
              >
                <Settings2 className="size-3.5" />
                <span>AI keys</span>
              </button>
            )}
          </div>
          <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{meta.text}</p>
          {!USE_MOCK && (
            <button
              type="button"
              onClick={openModal}
              className={cn(
                'mt-2.5 flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition',
                overrideActive
                  ? 'border-amber-300/70 bg-amber-50/80 text-amber-900 hover:bg-amber-50'
                  : 'border-border bg-background/70 text-muted-foreground hover:text-foreground',
              )}
            >
              <span className="flex items-center gap-1.5">
                <KeyRound className="h-3 w-3" />
                {overrideActive ? 'Session override active' : 'Using backend/.env'}
              </span>
              <span className="text-[10px] underline underline-offset-2">Edit</span>
            </button>
          )}
        </div>
        {!USE_MOCK && (
          <AiSettingsModal
            open={settingsOpen}
            onClose={() => setSettingsOpen(false)}
            onChanged={setOverrideActive}
          />
        )}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={!USE_MOCK ? openModal : undefined}
        title={meta.text}
        className={cn(
          'glass-pill hidden items-center gap-2 px-3 py-1.5 text-xs font-medium text-foreground md:flex',
          !USE_MOCK && 'cursor-pointer transition hover:bg-muted',
        )}
      >
        <span className={cn('size-2 shrink-0 rounded-full', meta.dot)} />
        <span>{meta.label}</span>
        {!USE_MOCK && overrideActive && (
          <span className="rounded-full bg-amber-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-amber-950">
            override
          </span>
        )}
      </button>
      {!USE_MOCK && (
        <AiSettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          onChanged={setOverrideActive}
        />
      )}
    </>
  );
}
