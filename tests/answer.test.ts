import { describe, expect, it } from "vitest";
import { checkAnswer, hashAnswer, normalizeAnswer } from "../src/lib/engine/answer";

describe("normalizeAnswer", () => {
  it("keeps choice text exactly", () => {
    expect(normalizeAnswer("choice", "1/4")).toBe("1/4");
    expect(normalizeAnswer("choice", "")).toBeNull();
    expect(normalizeAnswer("choice", null)).toBeNull();
  });
  it("strips everything but digits, dot and minus for numbers", () => {
    expect(normalizeAnswer("number", "$10")).toBe("10");
    expect(normalizeAnswer("number", " 25 % ")).toBe("25");
    expect(normalizeAnswer("number", "25.0")).toBe("25");
    expect(normalizeAnswer("number", "10.0004")).toBe("10");
    expect(normalizeAnswer("number", "-3.5")).toBe("-3.5");
    expect(normalizeAnswer("number", "abc")).toBeNull();
    expect(normalizeAnswer("number", 25)).toBe("25");
  });
});

describe("checkAnswer", () => {
  it("matches the hashed answer and nothing else", async () => {
    const salt = "s1";
    const num = { kind: "number" as const, salt, answerHash: await hashAnswer(salt, "25") };
    expect(await checkAnswer(num, "25%")).toBe(true);
    expect(await checkAnswer(num, "25 percent")).toBe(true);
    expect(await checkAnswer(num, "40")).toBe(false);
    expect(await checkAnswer(num, "")).toBe(false);
    const choice = { kind: "choice" as const, salt, answerHash: await hashAnswer(salt, "1/4") };
    expect(await checkAnswer(choice, "1/4")).toBe(true);
    expect(await checkAnswer(choice, "1/2")).toBe(false);
  });
});
