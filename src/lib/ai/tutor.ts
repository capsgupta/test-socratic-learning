/**
 * The AI tutor calls, shared by the browser app and the eval script.
 * Grading stays in code; the model only chats and comments on explanations.
 */
import Anthropic from "@anthropic-ai/sdk";
import type { PublicStep, Subject } from "../schema";
import { revealsAnswer } from "./leak";
import { fillPrompt, type PromptVars, type TutorMode } from "./prompt";

export interface Turn {
  who: "tutor" | "me";
  text: string;
}

export interface TutorContext {
  subject: Subject | null;
  level: number;
  nextTest: string;
  /** The step the student is working on now; its answer is NOT known here. */
  openStep: PublicStep | null;
  hintsGiven: number;
}

export function promptVars(ctx: TutorContext, mode: TutorMode, extra: Partial<PromptVars> = {}): PromptVars {
  const s = ctx.subject;
  const unit = s?.units.find((u) => u.current) ?? s?.units.find((u) => u.title === s.unit);
  const when = unit?.when ?? [unit?.quiz && `quiz ${unit.quiz}`, unit?.test && `test ${unit.test}`].filter(Boolean).join(", ");
  return {
    subject_name: s?.name ?? "none",
    unit_title: s?.unit ?? "none",
    unit_when: when || "none",
    unit_list: s ? s.units.map((u) => u.title).join("; ") : "none",
    subject_policy: [s?.policy, typeof s?.notes === "string" ? s.notes : ""].filter(Boolean).join(" ") || "none",
    student_level: String(ctx.level),
    next_test: ctx.nextTest || "none",
    step_question: ctx.openStep?.q ?? "none",
    // The browser never has the answer of an open step; the leak guard checks replies against its hash.
    step_answer: "none (not shared with you; never state a final answer anyway)",
    hints_given: ctx.openStep ? String(ctx.hintsGiven) : "none",
    mode,
    ...extra,
  };
}

/** The last ~10 turns as API messages, starting with a user turn. */
export function toMessages(turns: Turn[]): Anthropic.Beta.BetaMessageParam[] {
  const recent = turns.slice(-10);
  while (recent.length && recent[0].who !== "me") recent.shift();
  return recent.map((t) => ({ role: t.who === "me" ? "user" : "assistant", content: t.text }));
}

const BASE: Pick<Anthropic.Beta.MessageCreateParamsNonStreaming, "max_tokens" | "betas" | "fallbacks"> = {
  max_tokens: 16000,
  betas: ["server-side-fallback-2026-07-01"],
  // On a policy decline, let the API retry on its default fallback model.
  fallbacks: "default",
};

function textOf(res: Anthropic.Beta.BetaMessage): string | null {
  if (res.stop_reason === "refusal") return null;
  const text = res.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
  return text || null;
}

/**
 * A free-chat reply. If a step is open and the reply gives its answer away,
 * regenerate once, then fall back to an authored hint.
 */
export async function chatReply(client: Anthropic, model: string, template: string, ctx: TutorContext, mode: TutorMode, turns: Turn[]): Promise<string | null> {
  const system = fillPrompt(template, promptVars(ctx, mode));
  const messages = toMessages(turns);
  const ask = (sys: string) =>
    client.beta.messages.create({ ...BASE, model, system: sys, messages, output_config: { effort: "low" } }, { timeout: 45_000, maxRetries: 1 });

  let reply = textOf(await ask(system));
  if (reply && ctx.openStep && (await revealsAnswer(reply, ctx.openStep))) {
    reply = textOf(
      await ask(`${system}\n\nIMPORTANT: Your previous draft stated the answer to the current question. Do not state it, or any number or choice equal to it. Ask a smaller guiding question instead.`),
    );
    if (reply && (await revealsAnswer(reply, ctx.openStep))) {
      const h = ctx.openStep.hints;
      reply = `Let's keep working on it together. ${h[Math.min(ctx.hintsGiven, h.length - 1)]}`;
    }
  }
  return reply;
}

const FEEDBACK_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    feedback: { type: "string", description: "At most 2 sentences" },
    misconception: { type: ["string", "null"] },
    followUpQuestion: { type: ["string", "null"] },
  },
  required: ["feedback", "misconception", "followUpQuestion"],
  additionalProperties: false,
};

/** Feedback on a correct answer's explanation (the answer is known now: the student just gave it). */
export async function explanationFeedback(
  client: Anthropic,
  model: string,
  template: string,
  ctx: TutorContext,
  step: PublicStep,
  answer: string,
  why: string,
): Promise<string | null> {
  const system = fillPrompt(template, promptVars({ ...ctx, openStep: step }, "feedback", { step_answer: answer, hints_given: "none" }));
  const res = await client.beta.messages.create(
    {
      ...BASE,
      model,
      system,
      messages: [{ role: "user", content: `My answer: ${answer}\nWhy I think so: ${why}` }],
      output_config: { effort: "low", format: { type: "json_schema", schema: FEEDBACK_SCHEMA } },
    },
    { timeout: 45_000, maxRetries: 1 },
  );
  const text = textOf(res);
  if (!text) return null;
  try {
    const parsed = JSON.parse(text) as { feedback?: unknown };
    return typeof parsed.feedback === "string" && parsed.feedback.trim() ? parsed.feedback.trim() : null;
  } catch {
    return null;
  }
}

export function makeClient(apiKey: string): Anthropic {
  // The key is the user's own, typed into this browser; requests go straight to Anthropic.
  return new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
}
