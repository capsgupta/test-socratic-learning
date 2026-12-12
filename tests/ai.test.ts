import { readFileSync } from "node:fs";
import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { revealsAnswer } from "../src/lib/ai/leak";
import { extractSystemPrompt, fillPrompt, pickMode } from "../src/lib/ai/prompt";
import { chatReply, explanationFeedback, promptVars, toMessages, type TutorContext } from "../src/lib/ai/tutor";
import { lessons, subjects } from "../src/lib/data";
import { adaptLevel } from "../src/lib/engine/scoring";

const template = extractSystemPrompt(readFileSync("Design/docs/TUTOR_SYSTEM_PROMPT.md", "utf8"));
const math = subjects.find((s) => s.id === "math")!;
const ctx = (openStep = lessons.math[3]): TutorContext => ({ subject: math, level: 2, nextTest: "none", openStep, hintsGiven: 1 });

/** A stand-in for the Anthropic client that returns canned replies and records requests. */
function fakeClient(replies: string[]) {
  const calls: Record<string, unknown>[] = [];
  const client = {
    beta: {
      messages: {
        create: async (params: Record<string, unknown>) => {
          calls.push(params);
          return { stop_reason: "end_turn", content: [{ type: "text", text: replies.shift() ?? "" }] };
        },
      },
    },
  } as unknown as Anthropic;
  return { client, calls };
}

describe("system prompt", () => {
  it("is taken verbatim from the design kit and every placeholder gets filled", () => {
    expect(template.startsWith("You are Ponder, a friendly Socratic tutor")).toBe(true);
    const filled = fillPrompt(template, promptVars(ctx(), "tutor"));
    expect(filled).not.toMatch(/\{\{\w+\}\}/);
    expect(filled).toContain("Subject: Math 7 Accelerated");
    expect(filled).toContain("Current unit: Percents as Proportions (Dec)");
    expect(filled).toContain(lessons.math[3].q);
  });
  it("never puts an open step's answer in the prompt", () => {
    const filled = fillPrompt(template, promptVars(ctx(), "tutor"));
    expect(filled).toMatch(/Correct answer \(SECRET[^\n]*\): none/);
  });
  it("picks explain mode for teach-me questions", () => {
    expect(pickMode("explain photosynthesis")).toBe("explain");
    expect(pickMode("What is a proportion?")).toBe("explain");
    expect(pickMode("just tell me the answer")).toBe("tutor");
  });
});

describe("toMessages", () => {
  it("keeps the last 10 turns and starts with the student", () => {
    const turns = Array.from({ length: 13 }, (_, i) => ({ who: (i % 2 ? "me" : "tutor") as "me" | "tutor", text: String(i) }));
    const msgs = toMessages(turns);
    expect(msgs[0].role).toBe("user");
    expect(msgs.length).toBeLessThanOrEqual(10);
    expect(msgs[msgs.length - 1].content).toBe("12");
  });
});

describe("revealsAnswer", () => {
  it("catches numbers and percents equal to the answer", async () => {
    const step = lessons.math[3]; // $60 -> $45, answer 25
    expect(await revealsAnswer("It's 25%.", step)).toBe(true);
    expect(await revealsAnswer("That's 25 percent off", step)).toBe(true);
    expect(await revealsAnswer("How much cheaper is it than $60? Compare $15 to $60.", step)).toBe(false);
  });
  it("catches choice text and fractions", async () => {
    expect(await revealsAnswer("The answer is 1/4.", lessons.math[0])).toBe(true);
    expect(await revealsAnswer("How many quarters make a dollar?", lessons.math[0])).toBe(false);
    expect(await revealsAnswer("It's oxygen!", lessons.science[1])).toBe(true);
  });
});

describe("chatReply", () => {
  it("sends the right model, fallbacks and messages", async () => {
    const { client, calls } = fakeClient(["What do you already know about percents?"]);
    const reply = await chatReply(client, "claude-sonnet-5-5", template, ctx(null as never), "tutor", [{ who: "me", text: "help" }]);
    expect(reply).toBe("What do you already know about percents?");
    expect(calls[0]).toMatchObject({ model: "claude-sonnet-5-5", fallbacks: "default", messages: [{ role: "user", content: "help" }] });
  });
  it("regenerates once when the reply leaks the answer", async () => {
    const { client, calls } = fakeClient(["It's 25%.", "What's the change in price compared to the original?"]);
    const reply = await chatReply(client, "m", template, ctx(), "tutor", [{ who: "me", text: "tell me" }]);
    expect(calls).toHaveLength(2);
    expect(reply).toBe("What's the change in price compared to the original?");
  });
  it("falls back to an authored hint when it leaks twice", async () => {
    const { client } = fakeClient(["25%", "It is 25"]);
    const reply = await chatReply(client, "m", template, ctx(), "tutor", [{ who: "me", text: "tell me" }]);
    expect(reply).toContain(lessons.math[3].hints[1]);
    expect(reply).not.toMatch(/\b25\b/);
  });
});

describe("explanationFeedback", () => {
  it("returns the feedback field from the structured reply", async () => {
    const { client, calls } = fakeClient([JSON.stringify({ feedback: "You compared the change to the original. Nice.", misconception: null, followUpQuestion: null })]);
    const text = await explanationFeedback(client, "m", template, ctx(null as never), lessons.math[3], "25%", "15/60");
    expect(text).toBe("You compared the change to the original. Nice.");
    expect(JSON.stringify(calls[0])).toContain("json_schema");
  });
  it("returns null on a bad reply so the authored praise stays", async () => {
    const { client } = fakeClient(["not json"]);
    expect(await explanationFeedback(client, "m", template, ctx(null as never), lessons.math[3], "25%", "x")).toBeNull();
  });
});

describe("adaptLevel", () => {
  it("raises after two 3-star steps and lowers after two 1-star steps", () => {
    expect(adaptLevel(2, [3], 3)).toEqual({ level: 3, recent: [] });
    expect(adaptLevel(3, [3], 3)).toEqual({ level: 3, recent: [] });
    expect(adaptLevel(2, [1], 1)).toEqual({ level: 1, recent: [] });
    expect(adaptLevel(2, [3], 2)).toEqual({ level: 2, recent: [3, 2] });
  });
});
