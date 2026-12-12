# Ponder: handoff kit for Claude Code

1. Unzip this into an empty folder (it becomes your project root).
2. Create `.env.local` with `ANTHROPIC_API_KEY=...` and `ANTHROPIC_MODEL=claude-sonnet-5-5` (needed from Milestone 3 on).
3. Open the folder in Claude Code and paste the prompt from `KICKOFF_PROMPT.md`.

| File | What it is |
|---|---|
| `CLAUDE.md` | Project rules Claude Code reads automatically: stack, non-negotiables (no answer leaks, no ghostwriting), working style |
| `KICKOFF_PROMPT.md` | The first prompt to paste, plus follow-up prompts for each milestone |
| `docs/SPEC.md` | Screens, flows, lesson engine, AI endpoints, data model, milestones, acceptance criteria, privacy notes |
| `docs/TUTOR_SYSTEM_PROMPT.md` | The Socratic system prompt, the structured-output schema, 10 eval prompts |
| `docs/DESIGN.md`, `design/tokens.json` | Colors, type, components, motion, responsive rules |
| `design/reference/Main.dc.html` | The prototype (app). Its `<script>` holds the working lesson flow and points logic |
| `design/reference/Curriculum.dc.html` | The curriculum map board |
| `data/curriculum.json` | Subjects, units, timelines, History test dates, class AI policies (from the uploaded syllabus documents) |
| `data/lessons.json` | 15 authored Socratic steps across 5 subjects |
| `data/gamification.json` | Points, streak, stars, ranks and badge rules |
| `assets/` | Logo, star, flame and send icons (SVG) |

Note: the curriculum data comes from one school's 2026–27 syllabus documents. Swap in your own school's `curriculum.json` to reuse the app elsewhere.
