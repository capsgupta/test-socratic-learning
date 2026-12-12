import promptMarkdown from "../../../Design/docs/TUTOR_SYSTEM_PROMPT.md?raw";
import { extractSystemPrompt } from "./prompt";

export const SYSTEM_TEMPLATE = extractSystemPrompt(promptMarkdown);

/** Client-side limit from SPEC §8 (30 requests a minute). */
const recent: number[] = [];
export function underRateLimit(now = Date.now()): boolean {
  while (recent.length && now - recent[0] > 60_000) recent.shift();
  if (recent.length >= 30) return false;
  recent.push(now);
  return true;
}
