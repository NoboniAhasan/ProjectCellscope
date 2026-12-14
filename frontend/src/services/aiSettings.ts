export type AiProvider = 'auto' | 'gemini' | 'openrouter';

export interface AiSettings {
  provider: AiProvider;
  geminiApiKey: string;
  openrouterApiKey: string;
  openrouterModel: string;
}

export const EMPTY_AI_SETTINGS: AiSettings = {
  provider: 'auto',
  geminiApiKey: '',
  openrouterApiKey: '',
  openrouterModel: '',
};

const STORAGE_KEY = 'cellscope.ai-settings';

function isAiProvider(value: unknown): value is AiProvider {
  return value === 'auto' || value === 'gemini' || value === 'openrouter';
}

export function getAiSettings(): AiSettings {
  const raw = sessionStorage.getItem(STORAGE_KEY);
  if (!raw) return { ...EMPTY_AI_SETTINGS };

  const value: unknown = JSON.parse(raw);
  if (
    typeof value !== 'object' ||
    value === null ||
    !('provider' in value) ||
    !isAiProvider(value.provider) ||
    !('geminiApiKey' in value) ||
    typeof value.geminiApiKey !== 'string' ||
    !('openrouterApiKey' in value) ||
    typeof value.openrouterApiKey !== 'string' ||
    !('openrouterModel' in value) ||
    typeof value.openrouterModel !== 'string'
  ) {
    throw new Error('Saved AI settings are invalid. Clear them and enter the values again.');
  }

  return {
    provider: value.provider,
    geminiApiKey: value.geminiApiKey,
    openrouterApiKey: value.openrouterApiKey,
    openrouterModel: value.openrouterModel,
  };
}

export function saveAiSettings(settings: AiSettings): void {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

export function clearAiSettings(): void {
  sessionStorage.removeItem(STORAGE_KEY);
}

export function getAiRequestHeaders(): Record<string, string> {
  const settings = getAiSettings();
  const hasSettings =
    settings.provider !== 'auto' ||
    settings.geminiApiKey.length > 0 ||
    settings.openrouterApiKey.length > 0 ||
    settings.openrouterModel.length > 0;
  if (!hasSettings) return {};

  const headers: Record<string, string> = {
    'X-CellScope-Guide-Provider': settings.provider,
  };
  if (settings.provider !== 'openrouter' && settings.geminiApiKey) {
    headers['X-CellScope-Gemini-Api-Key'] = settings.geminiApiKey;
  }
  if (settings.provider !== 'gemini' && settings.openrouterApiKey) {
    headers['X-CellScope-Openrouter-Api-Key'] = settings.openrouterApiKey;
  }
  if (settings.provider !== 'gemini' && settings.openrouterModel) {
    headers['X-CellScope-Openrouter-Model'] = settings.openrouterModel;
  }
  return headers;
}
