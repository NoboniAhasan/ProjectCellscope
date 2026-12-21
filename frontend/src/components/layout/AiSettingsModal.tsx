import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, KeyRound, RotateCcw, ShieldCheck, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import {
  clearAiSettings,
  EMPTY_AI_SETTINGS,
  getAiSettings,
  saveAiSettings,
  type AiProvider,
  type AiSettings,
} from '../../services/api';
import { cn } from '../../lib/cn';

const PROVIDERS: Array<{ id: AiProvider; title: string; subtitle: string }> = [
  { id: 'auto', title: 'Automatic', subtitle: 'Use backend/.env defaults' },
  { id: 'gemini', title: 'Google Gemini', subtitle: 'Direct API · vision & text' },
  { id: 'openrouter', title: 'OpenRouter', subtitle: 'Multi-model gateway' },
];

const OPENROUTER_PRESETS = [
  'google/gemma-4-31b-it:free',
  'google/gemma-4-26b-a4b-it:free',
  'nvidia/nemotron-3.5-super-vl:free',
];

export function hasAiOverride(settings: AiSettings): boolean {
  return (
    settings.provider !== 'auto' ||
    settings.geminiApiKey.length > 0 ||
    settings.openrouterApiKey.length > 0 ||
    settings.openrouterModel.length > 0
  );
}

export function AiSettingsModal({
  open,
  onClose,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  onChanged?: (overrideActive: boolean) => void;
}) {
  const [settings, setSettings] = useState<AiSettings>({ ...EMPTY_AI_SETTINGS });
  const [error, setError] = useState('');
  const [showGemini, setShowGemini] = useState(false);
  const [showOpenRouter, setShowOpenRouter] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setShowGemini(false);
    setShowOpenRouter(false);
    try {
      setSettings(getAiSettings());
    } catch (err) {
      setSettings({ ...EMPTY_AI_SETTINGS });
      setError(err instanceof Error ? err.message : 'Could not load AI settings.');
    }
  }, [open]);

  const overrideActive = hasAiOverride(settings);

  const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    try {
      const cleaned: AiSettings = {
        provider: settings.provider,
        geminiApiKey: settings.geminiApiKey.trim(),
        openrouterApiKey: settings.openrouterApiKey.trim(),
        openrouterModel: settings.openrouterModel.trim(),
      };
      if (hasAiOverride(cleaned)) {
        saveAiSettings(cleaned);
        toast.success('Session AI settings saved');
        onChanged?.(true);
      } else {
        clearAiSettings();
        toast.success('Using server defaults from backend/.env');
        onChanged?.(false);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save AI settings.');
    }
  };

  const handleClear = () => {
    setError('');
    try {
      clearAiSettings();
      setSettings({ ...EMPTY_AI_SETTINGS });
      onChanged?.(false);
      toast.success('Cleared session override — using backend/.env');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not clear AI settings.');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="AI provider settings"
      description="Configure keys for AI Image Assessment, AI Outline Measurements, and the bilingual CellScope Guide."
      size="lg"
    >
      <form className="space-y-5" onSubmit={handleSave}>
        {/* Active source banner */}
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs',
            overrideActive
              ? 'border-amber-300/60 bg-amber-50/80 text-amber-950'
              : 'border-emerald-300/60 bg-emerald-50/80 text-emerald-950',
          )}
        >
          <div className="flex items-center gap-2.5">
            <span
              className={cn(
                'size-2 shrink-0 rounded-full',
                overrideActive ? 'bg-amber-500' : 'bg-emerald-500',
              )}
            />
            <span className="font-medium">
              {overrideActive
                ? `Browser tab override active (${settings.provider === 'auto' ? 'Auto' : settings.provider === 'gemini' ? 'Gemini' : 'OpenRouter'})`
                : 'Using server defaults from backend/.env'}
            </span>
          </div>
          {overrideActive && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2.5 py-1 font-semibold text-amber-900 shadow-sm transition hover:bg-white"
            >
              <RotateCcw className="h-3 w-3" /> Use server default
            </button>
          )}
        </div>

        {/* Provider card selector */}
        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Provider
          </legend>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {PROVIDERS.map((p) => {
              const active = settings.provider === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-label={p.title}
                  aria-pressed={active}
                  onClick={() => setSettings({ ...settings, provider: p.id })}
                  className={cn(
                    'flex flex-col items-start rounded-2xl border p-3.5 text-left transition',
                    active
                      ? 'border-primary bg-primary/10 ring-1 ring-primary/30'
                      : 'border-border bg-card hover:border-foreground/25 hover:bg-muted/50',
                  )}
                >
                  <span className="flex w-full items-center justify-between text-sm font-semibold text-foreground">
                    {p.title}
                    {active && <Sparkles className="h-3.5 w-3.5 text-primary" />}
                  </span>
                  <span className="mt-1 text-[11px] leading-snug text-muted-foreground">
                    {p.subtitle}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Credential cards */}
        <div className="space-y-3">
          {(settings.provider === 'auto' || settings.provider === 'gemini') && (
            <section className="rounded-2xl border border-border bg-muted/35 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="ai-gemini-key" className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <KeyRound className="h-4 w-4 text-emerald-700" />
                  Google Gemini API key
                </label>
                <span className={cn('text-[11px] font-medium', settings.geminiApiKey ? 'text-emerald-700' : 'text-muted-foreground')}>
                  {settings.geminiApiKey ? 'Key entered' : 'Optional override'}
                </span>
              </div>
              <div className="relative">
                <input
                  id="ai-gemini-key"
                  type={showGemini ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="AIza… (leave blank to use backend/.env)"
                  value={settings.geminiApiKey}
                  onChange={(e) => setSettings({ ...settings, geminiApiKey: e.target.value })}
                  className="input pr-10 font-mono text-xs"
                />
                <button
                  type="button"
                  aria-label={showGemini ? 'Hide Gemini key' : 'Show Gemini key'}
                  onClick={() => setShowGemini((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {showGemini ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Default model on the backend: <code className="rounded bg-background px-1">gemini-3.5-flash-lite</code> · Get a free key at Google AI Studio.
              </p>
            </section>
          )}

          {(settings.provider === 'auto' || settings.provider === 'openrouter') && (
            <section className="rounded-2xl border border-border bg-muted/35 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="ai-openrouter-key" className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <KeyRound className="h-4 w-4 text-cyan-800" />
                  OpenRouter API key
                </label>
                <span className={cn('text-[11px] font-medium', settings.openrouterApiKey ? 'text-cyan-800' : 'text-muted-foreground')}>
                  {settings.openrouterApiKey ? 'Key entered' : 'Optional override'}
                </span>
              </div>
              <div className="relative">
                <input
                  id="ai-openrouter-key"
                  type={showOpenRouter ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="sk-or-v1-… (leave blank to use backend/.env)"
                  value={settings.openrouterApiKey}
                  onChange={(e) => setSettings({ ...settings, openrouterApiKey: e.target.value })}
                  className="input pr-10 font-mono text-xs"
                />
                <button
                  type="button"
                  aria-label={showOpenRouter ? 'Hide OpenRouter key' : 'Show OpenRouter key'}
                  onClick={() => setShowOpenRouter((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {showOpenRouter ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="ai-openrouter-model" className="block text-xs font-medium text-muted-foreground">
                  OpenRouter model (optional)
                </label>
                <input
                  id="ai-openrouter-model"
                  type="text"
                  placeholder="Leave blank to use your account default"
                  value={settings.openrouterModel}
                  onChange={(e) => setSettings({ ...settings, openrouterModel: e.target.value })}
                  className="input font-mono text-xs"
                />
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {OPENROUTER_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setSettings({ ...settings, openrouterModel: preset })}
                      className={cn(
                        'rounded-full border px-2.5 py-0.5 font-mono text-[10px] transition',
                        settings.openrouterModel === preset
                          ? 'border-primary bg-primary/15 text-foreground'
                          : 'border-border bg-background text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>

        {/* Security note */}
        <p className="flex items-start gap-2 rounded-xl border border-border bg-background px-3.5 py-2.5 text-[11px] leading-relaxed text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
          <span>
            Keys stay in this browser tab&apos;s <code className="rounded bg-muted px-1">sessionStorage</code> and are never written to <code className="rounded bg-muted px-1">.env</code> or the database. Closing the tab clears them automatically.
          </span>
        </p>

        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
          <Button type="button" variant="ghost" disabled={!overrideActive} onClick={handleClear}>
            Clear override
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="glass" onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="primary">Save settings</Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
