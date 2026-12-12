import { describe, expect, it } from "vitest";
import { gamification } from "../src/lib/data";
import { award, badgesForLesson, badgesForStep } from "../src/lib/engine/badges";
import { rankFor, scoreStep, starsFor } from "../src/lib/engine/scoring";

const rules = gamification.points;

describe("scoreStep", () => {
  it("gives 25 for a clean, explained step", () => {
    const r = scoreStep({ wrongAttempts: 0, hintsUsed: 0, explained: true }, 0, rules);
    expect(r.points).toBe(25);
    expect(r.streak).toBe(1);
    expect(r.stars).toBe(3);
  });
  it("adds the streak bonus on every 3rd clean step", () => {
    expect(scoreStep({ wrongAttempts: 0, hintsUsed: 0, explained: true }, 2, rules).points).toBe(35);
    expect(scoreStep({ wrongAttempts: 0, hintsUsed: 0, explained: true }, 3, rules).points).toBe(25);
    expect(scoreStep({ wrongAttempts: 0, hintsUsed: 0, explained: true }, 5, rules).points).toBe(35);
  });
  it("a hint removes only the no-hint bonus and resets the streak", () => {
    const r = scoreStep({ wrongAttempts: 0, hintsUsed: 1, explained: true }, 2, rules);
    expect(r.points).toBe(20);
    expect(r.streak).toBe(0);
    expect(r.parts).not.toContain("No hints +5");
  });
  it("a wrong attempt removes the first-try bonus", () => {
    expect(scoreStep({ wrongAttempts: 2, hintsUsed: 0, explained: true }, 0, rules).points).toBe(20);
  });
});

describe("starsFor", () => {
  it("follows max(1, 3 - hints - (wrong ? 1 : 0))", () => {
    expect(starsFor({ wrongAttempts: 0, hintsUsed: 0 })).toBe(3);
    expect(starsFor({ wrongAttempts: 1, hintsUsed: 0 })).toBe(2);
    expect(starsFor({ wrongAttempts: 0, hintsUsed: 2 })).toBe(1);
    expect(starsFor({ wrongAttempts: 3, hintsUsed: 3 })).toBe(1);
  });
});

describe("rankFor", () => {
  it("finds the rank and progress to the next one", () => {
    expect(rankFor(0, gamification.ranks)).toEqual({ name: "Curious Mind", pct: 0, nextLabel: "50 points to Explorer" });
    expect(rankFor(110, gamification.ranks).name).toBe("Explorer");
    expect(rankFor(999, gamification.ranks)).toMatchObject({ name: "Philosopher", pct: 100 });
  });
});

describe("badges", () => {
  it("awards step and lesson badges by the rules", () => {
    expect(badgesForStep({ level: 3, clean: true, streak: 1 })).toEqual(["nohint"]);
    expect(badgesForStep({ level: 2, clean: true, streak: 3 })).toEqual(["streak"]);
    expect(badgesForStep({ level: 3, clean: false, streak: 0 })).toEqual([]);
    expect(badgesForLesson({ subjectsFinished: ["math"] })).toEqual(["first"]);
    expect(badgesForLesson({ subjectsFinished: ["math", "ela", "history"] })).toEqual(["first", "allround"]);
  });
  it("never awards a badge twice", () => {
    expect(award(["first"], ["first", "streak"])).toEqual({ all: ["first", "streak"], added: ["streak"] });
  });
});
