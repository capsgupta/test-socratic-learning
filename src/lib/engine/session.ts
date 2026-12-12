import type { Gamification, PublicStep } from "../schema";
import { award, badgesForLesson, badgesForStep } from "./badges";
import { scoreStep } from "./scoring";

export type MsgKind = "plain" | "question" | "hint" | "nudge" | "points" | "followup";
export interface Msg {
  id: number;
  who: "tutor" | "me";
  kind: MsgKind;
  label?: string;
  text: string;
}

export type Phase = "welcome" | "ask" | "explain" | "reflect" | "results";

export interface StepResult {
  level: number;
  title: string;
  stars: number;
}

/** What survives between visits (kept only in this browser). */
export interface Progress {
  points: number;
  streak: number;
  badges: string[];
  done: string[];
}

export interface SessionState {
  subjectId: string | null;
  unit: string;
  idx: number;
  phase: Phase;
  picked: string | null;
  numVal: string;
  why: string;
  hintsUsed: number;
  wrongAttempts: number;
  msgs: Msg[];
  results: StepResult[];
  lessonPts: number;
  newBadges: string[];
  progress: Progress;
  nextId: number;
}

export type Action =
  | { type: "start"; subjectId: string; unit: string }
  | { type: "pick"; choice: string }
  | { type: "setNum"; value: string }
  | { type: "setWhy"; value: string }
  /** The UI checks the answer (async hash compare) and reports the result. */
  | { type: "submit"; correct: boolean }
  | { type: "hint" }
  | { type: "sendWhy" }
  | { type: "next" }
  | { type: "ask"; text: string }
  | { type: "home" };

export interface Ctx {
  lessons: Record<string, PublicStep[]>;
  rules: Gamification["points"];
}

export const emptyProgress: Progress = { points: 0, streak: 0, badges: [], done: [] };

export function initialState(progress: Progress = emptyProgress): SessionState {
  return {
    subjectId: null,
    unit: "",
    idx: 0,
    phase: "welcome",
    picked: null,
    numVal: "",
    why: "",
    hintsUsed: 0,
    wrongAttempts: 0,
    msgs: [],
    results: [],
    lessonPts: 0,
    newBadges: [],
    progress,
    nextId: 1,
  };
}

export function currentSteps(s: SessionState, ctx: Ctx): PublicStep[] {
  return s.subjectId ? (ctx.lessons[s.subjectId] ?? []) : [];
}

export function currentStep(s: SessionState, ctx: Ctx): PublicStep | undefined {
  return currentSteps(s, ctx)[s.idx];
}

/** What the student typed or picked, as shown in their chat bubble. */
export function answerText(s: SessionState, step: PublicStep): string {
  if (step.kind === "choice") return s.picked ?? "";
  return `${step.prefix ?? ""}${s.numVal.trim()}${step.suffix ?? ""}`;
}

export function hasAnswer(s: SessionState, step: PublicStep): boolean {
  return step.kind === "choice" ? !!s.picked : !!s.numVal.trim();
}

function push(s: SessionState, msgs: Omit<Msg, "id">[]): Pick<SessionState, "msgs" | "nextId"> {
  let id = s.nextId;
  return { msgs: [...s.msgs, ...msgs.map((m) => ({ ...m, id: id++ }))], nextId: id };
}

function questionMsg(step: PublicStep, i: number, total: number): Omit<Msg, "id"> {
  return { who: "tutor", kind: "question", label: `Question ${i + 1} of ${total} · Level ${step.level}`, text: step.q };
}

const freshStep = { picked: null, numVal: "", why: "", hintsUsed: 0, wrongAttempts: 0 };

function finishStep(s: SessionState, step: PublicStep, extra: Omit<Msg, "id">[], ctx: Ctx): SessionState {
  const score = scoreStep({ wrongAttempts: s.wrongAttempts, hintsUsed: s.hintsUsed, explained: true }, s.progress.streak, ctx.rules);
  const { all, added } = award(s.progress.badges, badgesForStep({ level: step.level, clean: score.clean, streak: score.streak }));
  const head = score.clean
    ? "Nice work!"
    : s.hintsUsed > 0
      ? "You got there! Hints are there to help, and they're always OK to use."
      : "You got there by sticking with it!";
  return {
    ...s,
    ...push(s, [
      ...extra,
      { who: "tutor", kind: "points", label: `+${score.points} points`, text: `${head}\n${score.parts.join(" · ")}` },
      { who: "tutor", kind: "plain", text: step.praise },
      { who: "tutor", kind: "followup", label: "Follow-up", text: step.bridge },
    ]),
    phase: "reflect",
    why: "",
    results: [...s.results, { level: step.level, title: step.title, stars: score.stars }],
    lessonPts: s.lessonPts + score.points,
    newBadges: [...s.newBadges, ...added],
    progress: { ...s.progress, points: s.progress.points + score.points, streak: score.streak, badges: all },
  };
}

export function reduce(s: SessionState, a: Action, ctx: Ctx): SessionState {
  switch (a.type) {
    case "start": {
      const steps = ctx.lessons[a.subjectId];
      if (!steps?.length) return s;
      const base: SessionState = { ...s, ...freshStep, subjectId: a.subjectId, unit: a.unit, idx: 0, phase: "ask", results: [], lessonPts: 0, newBadges: [], msgs: [] };
      return {
        ...base,
        ...push(base, [
          {
            who: "tutor",
            kind: "plain",
            text: `Let's work on ${a.unit}. I'll ask one question at a time. Pick or type your answer, and tell me why you think so. Stuck? Ask for a hint.`,
          },
          questionMsg(steps[0], 0, steps.length),
        ]),
      };
    }
    case "pick":
      return s.phase === "ask" ? { ...s, picked: a.choice } : s;
    case "setNum":
      return { ...s, numVal: a.value };
    case "setWhy":
      return { ...s, why: a.value };
    case "submit": {
      const step = currentStep(s, ctx);
      if (!step || s.phase !== "ask") return s;
      if (!hasAnswer(s, step)) {
        return { ...s, ...push(s, [{ who: "tutor", kind: "plain", text: "Take a guess first. Even a wrong answer helps us see your thinking!" }]) };
      }
      const why = s.why.trim();
      const mine: Omit<Msg, "id"> = { who: "me", kind: "plain", text: answerText(s, step) + (why ? `\nWhy: ${why}` : "") };
      if (a.correct) {
        if (why) return finishStep(s, step, [mine], ctx);
        return { ...s, ...push(s, [mine, { who: "tutor", kind: "plain", text: step.ask }]), phase: "explain" };
      }
      return {
        ...s,
        ...push(s, [mine, { who: "tutor", kind: "nudge", label: "Think about it", text: step.nudge }]),
        wrongAttempts: s.wrongAttempts + 1,
        picked: null,
        numVal: "",
        progress: { ...s.progress, streak: 0 },
      };
    }
    case "hint": {
      const step = currentStep(s, ctx);
      if (!step || s.phase !== "ask" || s.hintsUsed >= step.hints.length) return s;
      return {
        ...s,
        ...push(s, [{ who: "tutor", kind: "hint", label: `Hint ${s.hintsUsed + 1} of ${step.hints.length}`, text: step.hints[s.hintsUsed] }]),
        hintsUsed: s.hintsUsed + 1,
        // A hint ends the no-hint streak right away (it can't be clean any more).
        progress: { ...s.progress, streak: 0 },
      };
    }
    case "sendWhy": {
      const step = currentStep(s, ctx);
      if (!step || s.phase !== "explain") return s;
      const why = s.why.trim();
      if (!why) {
        return { ...s, ...push(s, [{ who: "tutor", kind: "plain", text: "Try writing even one sentence. There's no wrong way to explain your thinking." }]) };
      }
      return finishStep(s, step, [{ who: "me", kind: "plain", text: why }], ctx);
    }
    case "next": {
      if (s.phase !== "reflect" || !s.subjectId) return s;
      const steps = currentSteps(s, ctx);
      if (s.idx + 1 >= steps.length) {
        const done = s.progress.done.includes(s.subjectId) ? s.progress.done : [...s.progress.done, s.subjectId];
        const { all, added } = award(s.progress.badges, badgesForLesson({ subjectsFinished: done }));
        return { ...s, phase: "results", newBadges: [...s.newBadges, ...added], progress: { ...s.progress, badges: all, done } };
      }
      const i = s.idx + 1;
      return { ...s, ...freshStep, ...push(s, [questionMsg(steps[i], i, steps.length)]), idx: i, phase: "ask" };
    }
    case "ask": {
      const text = a.text.trim();
      if (!text) return s;
      return {
        ...s,
        ...push(s, [
          { who: "me", kind: "plain", text },
          {
            who: "tutor",
            kind: "plain",
            text: "Good question! Before I help: what do you already know about it? Tell me one thing you're sure of, and one thing that's confusing you.",
          },
        ]),
      };
    }
    case "home":
      return { ...initialState(s.progress), nextId: s.nextId };
  }
}
