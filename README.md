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

## Current scope (static site, no server)

- Milestones 1 and 2 from `Design/docs/SPEC.md`: all screens, the lesson engine, hints, nudges, the explain step, points, streak, ranks, badges and results.
- Points and badges are saved only in the browser (localStorage). Nothing is sent anywhere.
- The ask bar gives a fixed Socratic reply. A real AI tutor (Milestone 3) needs a small server to keep the API key secret, which GitHub Pages can't provide.
- Answers are hashed rather than truly server-side. That stops casual peeking, but a determined student could still test each choice against the hash in the browser console.
