import type { Gamification } from "../schema";

export interface StepOutcome {
  wrongAttempts: number;
  hintsUsed: number;
  explained: boolean;
}

export interface StepScore {
  points: number;
  parts: string[];
  stars: number;
  /** Streak after this step. */
  streak: number;
  /** Correct on the first try with zero hints. */
  clean: boolean;
}

export function starsFor({ wrongAttempts, hintsUsed }: Pick<StepOutcome, "wrongAttempts" | "hintsUsed">): number {
  return Math.max(1, 3 - hintsUsed - (wrongAttempts > 0 ? 1 : 0));
}

export function scoreStep(outcome: StepOutcome, streakBefore: number, rules: Gamification["points"]): StepScore {
  const clean = outcome.wrongAttempts === 0 && outcome.hintsUsed === 0;
  const parts = [`Correct +${rules.correct}`];
  let points = rules.correct;
  if (outcome.wrongAttempts === 0) {
    points += rules.firstTry;
    parts.push(`First try +${rules.firstTry}`);
  }
  if (outcome.hintsUsed === 0) {
    points += rules.noHints;
    parts.push(`No hints +${rules.noHints}`);
  }
  if (outcome.explained) {
    points += rules.explained;
    parts.push(`Explained your thinking +${rules.explained}`);
  }
  const streak = clean ? streakBefore + 1 : 0;
  if (streak > 0 && streak % rules.streakBonusEvery === 0) {
    points += rules.streakBonus;
    parts.push(`${streak} in a row! +${rules.streakBonus}`);
  }
  return { points, parts, stars: starsFor(outcome), streak, clean };
}

export interface RankInfo {
  name: string;
  pct: number;
  nextLabel: string;
}

export function rankFor(points: number, ranks: Gamification["ranks"]): RankInfo {
  const sorted = [...ranks].sort((a, b) => a.min - b.min);
  let i = 0;
  sorted.forEach((r, idx) => {
    if (points >= r.min) i = idx;
  });
  const rank = sorted[i];
  const next = sorted[i + 1];
  if (!next) return { name: rank.name, pct: 100, nextLabel: "Top rank reached!" };
  return {
    name: rank.name,
    pct: Math.round((100 * (points - rank.min)) / (next.min - rank.min)),
    nextLabel: `${next.min - points} points to ${next.name}`,
  };
}

/**
 * Per-subject level (1-3), from SPEC §5: raise it after 2 steps in a row with 3 stars,
 * lower it after 2 steps in a row with 1 star.
 */
export function adaptLevel(level: number, recentStars: number[], stars: number): { level: number; recent: number[] } {
  const recent = [...recentStars, stars].slice(-2);
  if (recent.length === 2 && recent.every((s) => s === 3)) return { level: Math.min(3, level + 1), recent: [] };
  if (recent.length === 2 && recent.every((s) => s === 1)) return { level: Math.max(1, level - 1), recent: [] };
  return { level, recent };
}
