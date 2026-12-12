export type BadgeId = "first" | "nohint" | "streak" | "allround";

/** Badges earned by finishing one step. */
export function badgesForStep(args: { level: number; clean: boolean; streak: number }): BadgeId[] {
  const out: BadgeId[] = [];
  if (args.clean && args.level === 3) out.push("nohint");
  if (args.streak >= 3) out.push("streak");
  return out;
}

/** Badges earned by finishing a whole lesson. */
export function badgesForLesson(args: { subjectsFinished: string[] }): BadgeId[] {
  const out: BadgeId[] = ["first"];
  if (new Set(args.subjectsFinished).size >= 3) out.push("allround");
  return out;
}

/** Add badges the student doesn't have yet; returns the full list and the new ones. */
export function award(have: string[], earned: string[]): { all: string[]; added: string[] } {
  const all = [...have];
  const added: string[] = [];
  for (const id of earned) {
    if (!all.includes(id)) {
      all.push(id);
      added.push(id);
    }
  }
  return { all, added };
}
