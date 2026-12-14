import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Settings2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { Modal } from '../ui/Modal';
import {
  api,
  clearAiSettings,
  EMPTY_AI_SETTINGS,
  getAiSettings,
  saveAiSettings,
  type AiSettings,
  USE_MOCK,
} from '../../services/api';
import { cn } from '../../lib/cn';

/** Shows whether the UI is on the in-browser demo layer or talking to the real backend. */
export function ConnectionChip({ variant = 'pill' }: { variant?: 'pill' | 'card' }) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<AiSettings>({ ...EMPTY_AI_SETTINGS });
  const [settingsError, setSettingsError] = useState('');
  const q = useQuery({ queryKey: ['health'], queryFn: () => api.health(), refetchInterval: 20_000, retry: false });
  const h = q.data;
  const state = q.isError || (h && !h.ok) ? 'offline' : h?.mode === 'live' ? 'live' : h ? 'demo' : 'loading';
  const meta = {
    loading: { dot: 'bg-muted-foreground', label: 'Connecting', text: 'Checking connection status' },
    demo: { dot: 'bg-amber-300', label: 'Demo mode', text: 'In-browser data · backend not connected' },
    live: { dot: 'bg-emerald-300', label: 'Live API', text: h?.message ?? 'Connected to the CellScope backend' },
    offline: { dot: 'bg-rose-400', label: 'API offline', text: 'Cannot reach the backend — check it is running' },
  }[state];

  if (variant === 'card') {
    return (
      <>
        <div className="rounded-lg border border-border bg-muted p-3.5">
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
                onClick={() => {
                  setSettingsError('');
                  try {
                    setSettings(getAiSettings());
                  } catch (error) {
                    setSettingsError(error instanceof Error ? error.message : 'Could not load AI settings.');
                  }
                  setSettingsOpen(true);
                }}
                className="flex items-center gap-1 rounded-md p-1 text-[11px] font-medium text-muted-foreground transition hover:bg-background hover:text-foreground"
              >
                <Settings2 className="size-4" />
                <span>AI settings</span>
              </button>
            )}
          </div>
          <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{meta.text}</p>
        </div>
        {!USE_MOCK && (
          <Modal
            open={settingsOpen}
            onClose={() => setSettingsOpen(false)}
            title="AI provider settings"
            description="Add a provider key for the CellScope Guide, visual assessment, and AI outlines."
          >
            <form
              className="space-y-4"
              onSubmit={(event: FormEvent<HTMLFormElement>) => {
                event.preventDefault();
                setSettingsError('');
                try {
                  saveAiSettings(settings);
                  setSettingsOpen(false);
                } catch (error) {
                  setSettingsError(error instanceof Error ? error.message : 'Could not save AI settings.');
                }
              }}
            >
              <div className="rounded-lg border border-border bg-muted p-3 text-xs leading-relaxed text-muted-foreground">
                Keys stay in this browser tab session and are sent only with AI requests. They are not written to
                <code className="mx-1 rounded bg-background px-1">.env</code>
                or the database. They remain available through app restarts while this browser tab stays open. Use HTTPS when accessing CellScope over a network.
              </div>
              <div>
                <label htmlFor="ai-provider" className="label">Provider</label>
                <select
                  id="ai-provider"
                  className="input"
                  value={settings.provider}
                  onChange={(event) => {
                    const provider = event.target.value;
                    if (provider === 'auto' || provider === 'gemini' || provider === 'openrouter') {
                      setSettings({ ...settings, provider });
                    }
                  }}
                >
                  <option value="auto">Automatic</option>
                  <option value="gemini">Google Gemini</option>
                  <option value="openrouter">OpenRouter</option>
                </select>
              </div>
              <Field
                label="Gemini API key"
                type="password"
                autoComplete="new-password"
                value={settings.geminiApiKey}
                onChange={(event) => setSettings({ ...settings, geminiApiKey: event.target.value })}
              />
              <Field
                label="OpenRouter API key"
                type="password"
                autoComplete="new-password"
                value={settings.openrouterApiKey}
                onChange={(event) => setSettings({ ...settings, openrouterApiKey: event.target.value })}
              />
              <Field
                label="OpenRouter model (optional)"
                placeholder="Leave blank to use your account default"
                value={settings.openrouterModel}
                onChange={(event) => setSettings({ ...settings, openrouterModel: event.target.value })}
              />
              {settingsError && <p role="alert" className="text-sm text-rose-700">{settingsError}</p>}
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setSettingsError('');
                    try {
                      clearAiSettings();
                      setSettings({ ...EMPTY_AI_SETTINGS });
                    } catch (error) {
                      setSettingsError(error instanceof Error ? error.message : 'Could not clear AI settings.');
                    }
                  }}
                >
                  Clear
                </Button>
                <Button variant="glass" onClick={() => setSettingsOpen(false)}>Cancel</Button>
                <Button variant="primary" type="submit">Save settings</Button>
              </div>
            </form>
          </Modal>
        )}
      </>
    );
  }
  return (
    <span title={meta.text} className="glass-pill hidden items-center gap-2 px-3 py-1.5 text-xs font-medium text-foreground md:flex">
      <span className={cn('size-2 shrink-0 rounded-full', meta.dot)} />
      {meta.label}
    </span>
  );
}
