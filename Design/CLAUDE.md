# Ponder: Socratic tutor for middle school

Ponder is a web app that tutors 7th graders the Socratic way. It asks one question at a time, asks students to explain their thinking, answers mistakes with guiding questions, gives hints in small steps, and moves toward harder problems and exam prep. It is anchored in a real school's curriculum (`data/curriculum.json`).

Read these before writing code:
- `docs/SPEC.md`: screens, flows, rules, acceptance criteria (source of truth)
- `docs/TUTOR_SYSTEM_PROMPT.md`: the AI tutor's system prompt (use verbatim, fill the placeholders)
- `docs/DESIGN.md` and `design/tokens.json`: the visual design
- `design/reference/Main.dc.html`: the clickable prototype. Its markup shows layout and styling; its `<script>` shows the exact lesson flow and points logic. It uses a custom template format (`{{holes}}`, `<sc-for>`, `<sc-if>`), so read it as a reference only. Do not copy the format.
- `data/lessons.json`, `data/gamification.json`, `data/curriculum.json`: content and rules

## Stack (use unless told otherwise)
- Next.js (App Router) + TypeScript (strict) + Tailwind CSS. Map `design/tokens.json` into the Tailwind theme.
- Anthropic TypeScript SDK (`@anthropic-ai/sdk`). Model comes from `ANTHROPIC_MODEL` (default `claude-sonnet-5-5`). The key comes from `ANTHROPIC_API_KEY` and is used **server-side only**.
- Prisma: SQLite in dev, Postgres in prod.
- Vitest for unit tests, Playwright for end-to-end tests.
- Font: Lexend via `next/font/google`.

## Non-negotiable rules
1. **Never leak answers.** Answers to authored steps live on the server only. The client gets the question, choices and hint count, never `answer`. Every AI reply for a step is checked server-side for the answer text (case-insensitive, also numeric equivalents like "25%", "25 percent", "1/4") before it is sent. On a leak, regenerate once, then fall back to the authored hint or nudge.
2. **Never write the student's work.** No essays, paragraphs, speeches or homework answers, even if asked. The English class bans AI-written work. Redirect with a question instead.
3. **One question at a time.** Tutor turns end with at most one question.
4. **Hints get bigger in small steps**: smallest first, up to 3 per step. Hints never cost points.
5. **Grading of authored steps is deterministic** (string or number match in code), not done by the model. The model only gives feedback on explanations and handles free chat.
6. **Kid-safe and private.** Students are about 12–13 years old. Don't put names or personal details in prompts. Tell students not to share personal info. Refuse off-topic or unsafe requests kindly and steer back to learning. Keep tutor replies short (2–5 sentences) at about a 6th–7th grade reading level.
7. **Accessible.** Real `<button>`, `<label>` and `<input>` elements; touch targets of 48px or more; text contrast of 4.5:1 or more; keyboard-usable; `aria-live="polite"` on the chat log.

## Working style
- Build in the milestone order in `docs/SPEC.md` §8. After each milestone, run lint, typecheck and tests, then summarize what works.
- Load `data/*.json` through typed loaders validated with zod. Don't hard-code content in components.
- Keep the tutor engine in pure functions (`lib/engine/*`) so it can be unit-tested without the UI or the API.
- Ask before adding paid services or collecting any new student data.
