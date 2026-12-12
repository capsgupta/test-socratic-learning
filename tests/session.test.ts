import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { gamification, lessons } from "../src/lib/data";
import { checkAnswer } from "../src/lib/engine/answer";
import { currentStep, initialState, reduce, type Action, type Ctx, type SessionState } from "../src/lib/engine/session";

const ctx: Ctx = { lessons, rules: gamification.points };
const authored = JSON.parse(readFileSync("Design/data/lessons.json", "utf8")).lessons as Record<string, { answer: string | number }[]>;
const run = (s: SessionState, ...actions: Action[]) => actions.reduce((acc, a) => reduce(acc, a, ctx), s);

/** Enter the authored answer for the current step (the test knows it; the app doesn't). */
function enterRight(s: SessionState): SessionState {
  const step = currentStep(s, ctx)!;
  const ans = authored[s.subjectId!][s.idx].answer;
  return step.kind === "choice" ? run(s, { type: "pick", choice: String(ans) }) : run(s, { type: "setNum", value: String(ans) });
}

describe("lesson flow", () => {
  it("a perfect Math lesson earns 110 points and 3 badges", async () => {
    let s = run(initialState(), { type: "start", subjectId: "math", unit: "Percents as Proportions" });
    for (let i = 0; i < lessons.math.length; i++) {
      s = enterRight(s);
      s = run(s, { type: "setWhy", value: "because" });
      const correct = await checkAnswer(currentStep(s, ctx)!, s.picked ?? s.numVal);
      expect(correct).toBe(true);
      s = run(s, { type: "submit", correct }, { type: "next" });
    }
    expect(s.phase).toBe("results");
    expect(s.lessonPts).toBe(110);
    expect(s.progress.points).toBe(110);
    expect(s.newBadges.sort()).toEqual(["first", "nohint", "streak"]);
    expect(s.results.every((r) => r.stars === 3)).toBe(true);
  });

  it("wrong answers nudge without revealing the answer, and reset the streak", () => {
    let s = run(initialState({ points: 0, streak: 2, badges: [], done: [] }), { type: "start", subjectId: "math", unit: "x" });
    s = run(s, { type: "pick", choice: "1/2" }, { type: "submit", correct: false });
    const last = s.msgs[s.msgs.length - 1];
    expect(last.kind).toBe("nudge");
    expect(last.text).not.toContain("1/4");
    expect(s.progress.streak).toBe(0);
    expect(s.picked).toBeNull();
    expect(s.phase).toBe("ask");
  });

  it("asks for an explanation when the answer is right but unexplained", () => {
    let s = run(initialState(), { type: "start", subjectId: "math", unit: "x" });
    s = enterRight(s);
    s = run(s, { type: "submit", correct: true });
    expect(s.phase).toBe("explain");
    s = run(s, { type: "sendWhy" });
    expect(s.phase).toBe("explain"); // empty explanation is not accepted
    s = run(s, { type: "setWhy", value: "quarters" }, { type: "sendWhy" });
    expect(s.phase).toBe("reflect");
    expect(s.lessonPts).toBe(25);
  });

  it("hints go smallest first, stop at 3, and only cost the no-hint bonus", () => {
    let s = run(initialState(), { type: "start", subjectId: "math", unit: "x" });
    s = run(s, { type: "hint" }, { type: "hint" }, { type: "hint" }, { type: "hint" });
    expect(s.hintsUsed).toBe(3);
    expect(s.msgs.filter((m) => m.kind === "hint").map((m) => m.label)).toEqual(["Hint 1 of 3", "Hint 2 of 3", "Hint 3 of 3"]);
    s = enterRight(s);
    s = run(s, { type: "setWhy", value: "x" }, { type: "submit", correct: true });
    expect(s.lessonPts).toBe(20);
    expect(s.results[0].stars).toBe(1);
  });

  it("finishing 3 subjects earns All-Rounder", () => {
    let s = initialState({ points: 0, streak: 0, badges: ["first"], done: ["science", "ela"] });
    s = run(s, { type: "start", subjectId: "speech", unit: "x" });
    for (let i = 0; i < lessons.speech.length; i++) {
      s = enterRight(s);
      s = run(s, { type: "setWhy", value: "x" }, { type: "submit", correct: true }, { type: "next" });
    }
    expect(s.newBadges).toContain("allround");
    expect(s.newBadges).not.toContain("first");
  });
});

describe("answer protection", () => {
  it("the lessons shipped to the browser contain no answer fields", () => {
    const shipped = readFileSync("src/generated/lessons.json", "utf8");
    expect(shipped).not.toMatch(/"answer"\s*:/);
    for (const steps of Object.values(lessons)) for (const st of steps) expect(st).not.toHaveProperty("answer");
  });
});

describe("AI hooks in the session", () => {
  it("asks for feedback on the praise message after a correct, explained answer", () => {
    let s = run(initialState(), { type: "start", subjectId: "math", unit: "x" });
    s = enterRight(s);
    s = run(s, { type: "setWhy", value: "quarters" }, { type: "submit", correct: true });
    const praise = s.msgs.find((m) => m.id === s.feedback!.msgId)!;
    expect(praise.text).toBe(lessons.math[0].praise);
    expect(s.feedback).toMatchObject({ subjectId: "math", stepIdx: 0, answer: "1/4", why: "quarters" });
    s = run(s, { type: "replaceMsg", id: praise.id, text: "AI feedback" }, { type: "feedbackDone" });
    expect(s.msgs.find((m) => m.id === praise.id)!.text).toBe("AI feedback");
    expect(s.feedback).toBeNull();
  });

  it("an AI question waits for the tutor's reply", () => {
    let s = run(initialState(), { type: "ask", text: "why?", ai: true });
    expect(s.pending).toBe(true);
    expect(s.msgs.map((m) => m.who)).toEqual(["me"]);
    s = run(s, { type: "ask", text: "again", ai: true });
    expect(s.msgs).toHaveLength(1);
    s = run(s, { type: "tutorReply", text: "What do you know so far?" });
    expect(s.pending).toBe(false);
    expect(s.msgs.map((m) => m.who)).toEqual(["me", "tutor"]);
  });
});
