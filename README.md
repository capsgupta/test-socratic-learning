# Ponder: Socratic Learning

A simple app that teaches kids by asking questions, Socratic style.
It guides them to work out answers themselves instead of just telling them.

Live site (once GitHub Pages is on): https://capsgupta.github.io/test-socratic-learning/

## What's here

- `Design/`: the handoff kit from Claude Design (spec, design tokens, prototype, lesson data). The app reads its content straight from `Design/data/`.
- `src/`: the app (React + TypeScript, built with Vite).
  - `src/lib/engine/`: the lesson rules as plain functions (answer checking, points, stars, streak, ranks, badges, lesson flow).
  - `src/App.tsx`, `src/components/`: the screens.
- `scripts/build-lessons.ts`: copies the lessons for the browser and swaps each answer for a salted hash, so the answers aren't sitting in the page.
- `tests/` (unit tests) and `e2e/` (browser tests that play a lesson).

## Run it on your computer

Needs Node.js 22.

```bash
npm install
npm run dev
```

Other commands: `npm test`, `npm run e2e`, `npm run lint`, `npm run typecheck`, `npm run build`.

## Publishing

Every push to `main` runs `.github/workflows/deploy.yml`: lint, typecheck, tests, build, then deploy to GitHub Pages.
One-time setup: repo **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## AI tutor (bring your own key)

The app runs fully without AI. To turn on the AI tutor, a grown-up clicks **AI tutor: off** in the header and pastes an Anthropic API key (get one at console.anthropic.com → API keys).

- The key is saved in that browser's localStorage only, and sent only to api.anthropic.com, straight from the browser. There is no server.
- Anyone using that browser could find the key, so **set a monthly spending limit on it** in the Anthropic Console, and use **Remove key** on shared computers.
- Default model: `claude-sonnet-5-5` (from the design kit). Opus 5.5 and Haiku 5.5 can be picked in settings.
- What the AI does: answers free questions from the ask bar Socratically, and gives short feedback on the student's explanation after a correct answer. It never grades. Grading stays in code.
- The system prompt is taken word for word from `Design/docs/TUTOR_SYSTEM_PROMPT.md`.
- Answer-leak guard: the browser doesn't know the answer to an open question, only its hash, so every number, fraction and choice in an AI reply is checked against that hash. A reply that gives the answer away is regenerated once, then replaced with an authored hint.
- If the AI is unavailable or the key is wrong, the lessons still work and the tutor gives a friendly fallback reply.

To check the tutor's behaviour against the 10 tricky prompts from the design kit (costs a few cents):

```bash
ANTHROPIC_API_KEY=sk-ant-... npm run eval
```

## Current scope

- Milestones 1 to 3 from `Design/docs/SPEC.md`: all screens, the lesson engine, hints, nudges, the explain step, points, streak, ranks, badges, results, and the AI tutor.
- Points, badges and the key are saved only in the browser (localStorage).
- Answers are hashed rather than truly server-side. That stops casual peeking, but a determined student could still test each choice against the hash in the browser console.
- Not built yet: Milestone 4 (AI-generated practice, test countdown chips) and Milestone 5 (accounts, parent/teacher dashboard).
