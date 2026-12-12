/** Builds the tutor system prompt from Design/docs/TUTOR_SYSTEM_PROMPT.md (used verbatim). */

export type TutorMode = "tutor" | "explain" | "feedback";

export interface PromptVars {
  subject_name: string;
  unit_title: string;
  unit_when: string;
  unit_list: string;
  subject_policy: string;
  student_level: string;
  next_test: string;
  step_question: string;
  step_answer: string;
  hints_given: string;
  mode: TutorMode;
}

/** The system prompt is the first fenced code block in the markdown file. */
export function extractSystemPrompt(markdown: string): string {
  const m = markdown.match(/```\n([\s\S]*?)\n```/);
  if (!m) throw new Error("No system prompt block found in TUTOR_SYSTEM_PROMPT.md");
  return m[1];
}

export function fillPrompt(template: string, vars: PromptVars): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    const v = (vars as unknown as Record<string, string | undefined>)[key];
    return v && v.trim() ? v : "none";
  });
}

/** "explain photosynthesis", "teach me…", "what is…" go to step-by-step explain mode. */
export function pickMode(text: string): TutorMode {
  return /^\s*(please\s+)?(explain|teach me|what is|what are|how does|how do)\b/i.test(text) ? "explain" : "tutor";
}
