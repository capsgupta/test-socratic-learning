export type AnswerKind = "choice" | "number";

/**
 * Turn a student's input into the canonical form that gets hashed.
 * choice: the exact choice text. number: keep only 0-9 . - and round to 3 decimals
 * (the spec's 0.001 tolerance). Returns null for empty or unreadable input.
 */
export function normalizeAnswer(kind: AnswerKind, input: string | number | null | undefined): string | null {
  if (input === null || input === undefined) return null;
  if (kind === "choice") {
    const s = String(input);
    return s.length ? s : null;
  }
  const cleaned = String(input).replace(/[^0-9.-]/g, "");
  if (!cleaned) return null;
  const n = Number.parseFloat(cleaned);
  if (!Number.isFinite(n)) return null;
  const rounded = Math.round(n * 1000) / 1000;
  return String(rounded === 0 ? 0 : rounded);
}

export async function hashAnswer(salt: string, normalized: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${salt}:${normalized}`);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Deterministic check: does this input match the step's hashed answer? */
export async function checkAnswer(
  step: { kind: AnswerKind; salt: string; answerHash: string },
  input: string | number | null | undefined,
): Promise<boolean> {
  const normalized = normalizeAnswer(step.kind, input);
  if (normalized === null) return false;
  return (await hashAnswer(step.salt, normalized)) === step.answerHash;
}
