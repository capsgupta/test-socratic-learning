import { checkAnswer } from "../engine/answer";
import type { PublicStep } from "../schema";

/**
 * Does this reply give away the current step's answer?
 * The browser never has the answer itself, only its salted hash, so we test every
 * candidate in the reply against the hash: each choice the reply mentions, plus every
 * number and fraction in it (catches "25", "25%", "25 percent", "1/4").
 */
export async function revealsAnswer(reply: string, step: PublicStep): Promise<boolean> {
  const lower = reply.toLowerCase();
  const candidates = new Set<string>();
  if (step.kind === "choice") {
    for (const c of step.choices) if (lower.includes(c.toLowerCase())) candidates.add(c);
    for (const f of reply.match(/-?\d+\s*\/\s*\d+/g) ?? []) candidates.add(f.replace(/\s+/g, ""));
  }
  for (const n of reply.match(/-?\d[\d,]*(?:\.\d+)?/g) ?? []) candidates.add(n.replace(/,/g, ""));
  for (const c of candidates) {
    if (await checkAnswer(step, c)) return true;
  }
  return false;
}
