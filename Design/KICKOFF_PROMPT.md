# Paste this into Claude Code

> I'm building **Ponder**, a Socratic tutor web app for middle schoolers. This folder has everything you need: `CLAUDE.md` (rules and stack), `docs/SPEC.md` (product spec, milestones and acceptance criteria), `docs/TUTOR_SYSTEM_PROMPT.md` (the AI tutor prompt and eval cases), `docs/DESIGN.md` + `design/tokens.json` (visual design), `design/reference/*.dc.html` (a clickable prototype to match; read its markup and script as a reference only), `data/*.json` (curriculum, starter lessons and gamification rules) and `assets/` (logo and icons).
>
> Please:
> 1. Read all of those files first, then give me a short plan for Milestone 1 and Milestone 2 and the file structure you'll create.
> 2. Build **Milestone 1** (scaffold + static UI matching the prototype) and **Milestone 2** (lesson engine, server-side answer checking, hints, points, streak, ranks, badges and results, with no AI yet). Include unit tests for the engine and a Playwright test that plays the full Math lesson.
> 3. Stop after Milestone 2, run lint, typecheck and tests, and tell me how to run it locally. Then wait for my go-ahead on Milestone 3 (AI tutor).
>
> Use `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL` from `.env.local` when we get to the AI. Never send lesson answers to the browser.

## Later prompts
- **Milestone 3:** "Go ahead with Milestone 3: the AI tutor. Use `docs/TUTOR_SYSTEM_PROMPT.md` exactly, add the answer-leak guard, and turn the 10 eval prompts into an automated eval script I can run with `npm run eval`."
- **Milestone 4:** "Milestone 4: generate practice steps for any unit in `curriculum.json`, plus test-countdown chips and the review list."
- **Milestone 5:** "Milestone 5: accounts, Prisma persistence and the parent/teacher dashboard. List the privacy decisions I need to make before you start."
- **New content:** "Add a lesson for [unit] to `data/lessons.json` with 3 steps (Levels 1–3), each with 3 hints, a nudge, an ask, praise and a bridge, in the same style as the existing ones."
