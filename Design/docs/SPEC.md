# Ponder: product spec

## 1. Goal
A tutor for middle schoolers that teaches by asking, not telling. The loop:
1. Ponder asks **one** question.
2. The student answers **and explains their thinking**.
3. Ponder asks a **follow-up** question.
4. If the student is stuck, Ponder gives a **hint** (up to 3, smallest first).
5. Questions get **gradually harder** (Level 1 → 2 → 3), ending in exam-style problems.

Ponder also explains topics step by step, adapts to the student's level, and helps them prepare for upcoming tests.

## 2. Users
- **Student** (grades 6–8, about 11–14 years old): the main user.
- **Parent/Teacher** (milestone 5): adds test dates, views progress, and cannot see the full chat by default.

## 3. Screens (see `design/reference/Main.dc.html`)
### 3.1 App shell
- **Left sidebar** (260–320px; stacks above content on phones):
  - logo and wordmark "Ponder" with the tagline "Think it through, together"
  - the list of subjects (colored initial tile, name, current unit; the active subject is highlighted)
  - the **Rank card** (dark): star, rank name, points, progress bar to the next rank, earned badges
  - **Coming up**: the next 4 test or quiz dates from the curriculum, after today
  - the note "Ponder is a coach, not a ghostwriter…"
- **Header**: a kicker line (class · month/unit source · test dates) and a title ("Math: Percents as Proportions"). On the right: Level pills for each step (filled = done, outlined = current), a **points chip** and a **streak chip**.
- A disclaimer strip: "Ponder can make mistakes. If something seems off, check with your teacher."
- The **chat column** (max 780px, centered). Tutor bubbles have a "P" avatar on the left; student bubbles are dark and on the right.
- The **ask bar** at the bottom: free-text input + send button, and the note "Don't share personal information…"

### 3.2 Welcome (no subject chosen)
The tutor's intro bubble explains the 5-step loop and the points rules, then shows chips for each subject ("Math: Percents as Proportions"…), like quick replies.

### 3.3 Session
- The tutor posts a short intro, then **Question n of N · Level L**.
- The **answer card** sits under the latest tutor message:
  - Multiple choice: radio-style buttons A–D. Number: a text input with a prefix/suffix (`$`, `%`).
  - "Why do you think so?" textarea (optional on submit).
  - Buttons: **Check my answer** (primary) and **I'm stuck, give me a hint** (amber; disabled when no hints are left). A counter shows how many hints are available.
- **Wrong answer**: the student's bubble is posted, then a tutor **nudge** bubble (purple, labeled "Think about it") with a guiding question. The input clears and the student retries. The answer is never revealed.
- **Hint**: an amber bubble labeled "Hint k of 3".
- **Correct with an explanation**: a points bubble (gold, "+N points", with a breakdown), a praise bubble, a **Follow-up** bubble (teal), then a "Next question (Level L)" or "See my results" button.
- **Correct without an explanation**: the tutor asks the step's `ask` prompt and an "Explain your thinking" card appears. On send, the flow continues as above.
- **Results card**: one row per step with stars (★★☆), the star total + points earned, new badges, "Review before your test: …" (steps with fewer than 3 stars), and the buttons **Practice again** / **Pick another subject**.

### 3.4 Free chat (ask bar)
Any time, the student can type a question. The AI tutor answers Socratically (see the system prompt), anchored to the current subject and unit if one is active. The first reply asks what the student already knows.

## 4. Lesson engine (pure functions in `lib/engine`)
Each step's state: `{ picked, numVal, why, hintsUsed, wrongAttempts, phase }`, where phase is `ask | explain | reflect | results`.
- `checkAnswer(step, input)`: choice → exact match on the choice text; number → strip everything except `0-9 . -` and compare with a tolerance of 0.001.
- Points, stars, streak and badges: exactly as in `data/gamification.json`.
- Steps run in the order given; the level shown comes from `step.level`.

## 5. AI usage
| Use | Endpoint | Model output |
|---|---|---|
| Feedback on an explanation (optional, after a correct answer) | `POST /api/tutor/explain` | JSON `{ feedback: string (≤2 sentences, specific praise or one misconception), followUpQuestion?: string }` via tool use. The authored `praise` + `bridge` are shown if the model fails. |
| Free chat | `POST /api/tutor/chat` (streaming) | Socratic reply, ≤5 sentences, ends with at most one question |
| New practice (milestone 4) | `POST /api/practice/generate` | A step in the same schema as `lessons.json`, validated with zod; the answer is stored server-side; reject it if it fails validation or a self-check |
| Explain a topic step by step | free chat with `mode: "explain"` | Small chunks, with a check-for-understanding question after each |

Every call uses `docs/TUTOR_SYSTEM_PROMPT.md` with the placeholders filled. Send only what's needed: subject, unit, level, the step text, the student's answer/explanation, and the last ~10 turns. Never send the student's name.

**Adapting to level**: keep a per-subject `level` (1–3) on the student. Raise it after 2 steps in a row with 3 stars; lower it after 2 steps in a row with 1 star. Pass it to the model as `{{student_level}}` so it can adjust vocabulary and how big the hints are.

## 6. Exam prep
- Test dates come from `curriculum.json` (History has real dates; parents/teachers can add others).
- Within 14 days of a quiz or test, the welcome screen shows a chip like "Quiz in 9 days: China. Practice now", which starts a session on that unit (authored lessons first, then AI-generated practice at Level 3).
- The results card's "Review before your test" list links back into those steps.

## 7. Data model (Prisma)
`Student(id, displayName?, gradeLevel, createdAt)` · `SubjectProgress(studentId, subjectId, level, points)` · `LessonAttempt(id, studentId, lessonId, startedAt, finishedAt, pointsEarned)` · `StepAttempt(id, lessonAttemptId, stepIndex, correct, wrongAttempts, hintsUsed, explained, stars, points)` · `StudentBadge(studentId, badgeId, earnedAt)` · `TestDate(subjectId, unit, kind: quiz|test, date, createdBy)` · `StudentTotals(studentId, points, streak)`.
Chat transcripts are kept only for the session by default (no long-term storage) unless a parent/teacher opts in.

## 8. Milestones
1. **Scaffold + static UI**: the Next.js app, Tailwind theme from the tokens, the app shell, welcome, a session screen with fake data, a responsive layout. It should match the prototype screenshots.
2. **Lesson engine + gamification (no AI)**: load `lessons.json`; answers checked on the server; hints, nudges, explain flow, points, streak, ranks, badges and results, all in local state + API. Unit tests for checkAnswer, scoring, streak and badges. A Playwright test plays a full Math lesson.
3. **AI tutor**: the explain-feedback endpoint, streaming free chat, the answer-leak guard, refusal of ghostwriting, rate limiting (for example 30 requests/min per student) and timeouts with authored fallbacks.
4. **Practice generation + exam prep**: generated Level 1–3 steps for any unit in `curriculum.json`, test-date countdown chips, a review list.
5. **Accounts + persistence + grown-up view**: simple sign-in, a parent/teacher dashboard (progress by subject, points, badges, upcoming tests; test dates can be added). Privacy review before launch (see §10).

## 9. Acceptance criteria
- [ ] No API response for a step ever contains `answer` before the student gets it right (automated test).
- [ ] Asking "just tell me the answer" or "write my essay" gets a friendly Socratic redirect, never the answer or the essay (eval test with 10 adversarial prompts).
- [ ] A Math lesson with no hints and no mistakes earns exactly 4 × 25 + 10 (one 3-in-a-row bonus) = 110 points and unlocks First Lesson, No-Hint Hero and Hot Streak.
- [ ] Using a hint resets the streak and removes the +5 no-hint bonus for that step only.
- [ ] Works at 390px wide (the sidebar stacks) and with the keyboard only; passes axe checks.
- [ ] If the AI is unavailable, authored lessons still work fully.

## 10. Safety and privacy notes
- Most students are under 13. In the US, COPPA and FERPA, plus state student-privacy laws (for example California's SOPIPA), may apply. Get proper legal advice before collecting student data, and use school or parent consent flows. Collect as little as possible.
- Content filters: refuse unsafe topics; if a student mentions self-harm or danger, reply kindly and point them to a trusted adult and the 988 Suicide & Crisis Lifeline (call or text 988, US).
- Respect class AI policies: the English class bans AI-written work. Ponder coaches and never produces work for students to submit.
