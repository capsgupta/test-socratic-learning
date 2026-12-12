/** The parent's Anthropic API key and model choice, kept in this browser only. */
const KEY = "ponder.anthropicKey";
const MODEL = "ponder.model";

export const MODELS = [
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5 (recommended in the design kit)" },
  { id: "claude-opus-5-5", label: "Claude Opus 5.5 (smartest, costs about 2x)" },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5 (fastest, cheapest)" },
] as const;
export const DEFAULT_MODEL = "claude-sonnet-5-5";

export interface AiSettings {
  apiKey: string;
  model: string;
}

export function loadAiSettings(): AiSettings {
  try {
    return { apiKey: localStorage.getItem(KEY) ?? "", model: localStorage.getItem(MODEL) ?? DEFAULT_MODEL };
  } catch {
    return { apiKey: "", model: DEFAULT_MODEL };
  }
}

export function saveAiSettings(s: AiSettings): void {
  if (s.apiKey) localStorage.setItem(KEY, s.apiKey);
  else localStorage.removeItem(KEY);
  localStorage.setItem(MODEL, s.model);
}
