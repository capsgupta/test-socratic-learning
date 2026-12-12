import { useEffect, useMemo, useReducer, useRef, useState, type FormEvent } from "react";
import Anthropic from "@anthropic-ai/sdk";
import { AiSettingsDialog } from "./components/AiSettingsDialog";
import { Sidebar } from "./components/Sidebar";
import { Flame, Send, Star } from "./components/icons";
import { SYSTEM_TEMPLATE, underRateLimit } from "./lib/ai/browser";
import { pickMode } from "./lib/ai/prompt";
import { loadAiSettings, saveAiSettings, type AiSettings } from "./lib/ai/settings";
import { chatReply, explanationFeedback, makeClient, type TutorContext } from "./lib/ai/tutor";
import { curriculum, gamification, lessons, subjects, upcoming } from "./lib/data";
import { checkAnswer } from "./lib/engine/answer";
import {
  currentStep,
  currentSteps,
  DEFAULT_LEVEL,
  emptyProgress,
  initialState,
  reduce,
  type Action,
  type Ctx,
  type Msg,
  type Progress,
  type SessionState,
} from "./lib/engine/session";
import type { Subject } from "./lib/schema";

const ctx: Ctx = { lessons, rules: gamification.points };
const STORAGE_KEY = "ponder.progress.v1";
const LETTERS = ["A", "B", "C", "D"];

/** Progress stays in this browser only; nothing is sent anywhere. */
function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...emptyProgress, ...(JSON.parse(raw) as Partial<Progress>) } : emptyProgress;
  } catch {
    return emptyProgress;
  }
}

function friendlyError(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
    return "My AI connection isn't working because the API key was turned down. A grown-up can fix it in AI settings. Meanwhile, what do you already know about your question?";
  }
  if (err instanceof Anthropic.RateLimitError) {
    return "I'm getting a lot of questions right now. Give me a minute. While you wait, what's one thing you already know about it?";
  }
  return "I couldn't think of an answer just now. While we wait, tell me one thing you're sure of about your question, and one thing that's confusing you.";
}

function nextTestFor(subject: Subject | null): string {
  if (!subject) return "none";
  const t = upcoming(new Date(), 50).find((u) => u.label.startsWith(`${subject.short} `));
  return t ? `${t.label} on ${t.date}` : "none";
}

function reducer(s: SessionState, a: Action) {
  return reduce(s, a, ctx);
}

function Bubble({ m }: { m: Msg }) {
  const tutor = m.who === "tutor";
  return (
    <div className={`msg ${tutor ? "tutor" : "me"}`}>
      {tutor && (
        <span className="avatar" aria-hidden="true">
          P
        </span>
      )}
      <div className={`bubble ${tutor ? m.kind : ""}`}>
        <span className="sr-only">{tutor ? "Ponder said:" : "You said:"}</span>
        {m.label && <span className="bubble-label">{m.label}</span>}
        <span className="text">{m.text}</span>
      </div>
    </div>
  );
}

export default function App() {
  const [s, dispatch] = useReducer(reducer, undefined, () => initialState(loadProgress()));
  const [askVal, setAskVal] = useState("");
  const [checking, setChecking] = useState(false);
  const [pop, setPop] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const prevPoints = useRef(s.progress.points);
  const [ai, setAi] = useState<AiSettings>(loadAiSettings);
  const [aiOpen, setAiOpen] = useState(false);
  const client = useMemo(() => (ai.apiKey ? makeClient(ai.apiKey) : null), [ai.apiKey]);
  const handledFeedback = useRef(new Set<number>());

  const steps = currentSteps(s, ctx);
  const step = currentStep(s, ctx);
  const subject = subjects.find((x) => x.id === s.subjectId) ?? null;

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s.progress));
    if (s.progress.points > prevPoints.current) {
      setPop(true);
      const t = setTimeout(() => setPop(false), 320);
      prevPoints.current = s.progress.points;
      return () => clearTimeout(t);
    }
    prevPoints.current = s.progress.points;
  }, [s.progress]);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "end", behavior: "smooth" });
  }, [s.msgs.length, s.phase]);

  function tutorContext(state: SessionState): TutorContext {
    const sub = subjects.find((x) => x.id === state.subjectId) ?? null;
    const open = state.phase === "ask" ? (currentStep(state, ctx) ?? null) : null;
    return {
      subject: sub,
      level: sub ? (state.progress.levels[sub.id] ?? DEFAULT_LEVEL) : DEFAULT_LEVEL,
      nextTest: nextTestFor(sub),
      openStep: open,
      hintsGiven: state.hintsUsed,
    };
  }

  // After a correct, explained answer: swap the authored praise for AI feedback on the explanation.
  useEffect(() => {
    const fb = s.feedback;
    if (!fb || handledFeedback.current.has(fb.msgId)) return;
    handledFeedback.current.add(fb.msgId);
    const stepForFb = lessons[fb.subjectId]?.[fb.stepIdx];
    if (!client || !stepForFb) {
      dispatch({ type: "feedbackDone" });
      return;
    }
    const tctx = tutorContext(s);
    explanationFeedback(client, ai.model, SYSTEM_TEMPLATE, tctx, stepForFb, fb.answer, fb.why)
      .then((text) => {
        if (text) dispatch({ type: "replaceMsg", id: fb.msgId, text });
      })
      .catch(() => {
        /* keep the authored praise */
      })
      .finally(() => dispatch({ type: "feedbackDone" }));
    // Runs once per feedback request; the other values are read at that moment on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.feedback]);

  const start = (sub: Subject) => dispatch({ type: "start", subjectId: sub.id, unit: sub.unit });

  async function check() {
    if (!step || checking) return;
    setChecking(true);
    try {
      const input = step.kind === "choice" ? s.picked : s.numVal;
      dispatch({ type: "submit", correct: await checkAnswer(step, input) });
    } finally {
      setChecking(false);
    }
  }

  async function sendAsk(e: FormEvent) {
    e.preventDefault();
    const text = askVal.trim();
    if (!text || s.pending) return;
    setAskVal("");
    if (!client) {
      dispatch({ type: "ask", text });
      return;
    }
    dispatch({ type: "ask", text, ai: true });
    if (!underRateLimit()) {
      dispatch({ type: "tutorReply", text: "Let's slow down a little. Take a minute to think about it, then ask me again." });
      return;
    }
    const turns = [...s.msgs.map((m) => ({ who: m.who, text: m.label ? `${m.label}: ${m.text}` : m.text })), { who: "me" as const, text }];
    try {
      const tctx = tutorContext(s);
      const reply = await chatReply(client, ai.model, SYSTEM_TEMPLATE, tctx, tctx.openStep ? "tutor" : pickMode(text), turns);
      dispatch({
        type: "tutorReply",
        text: reply ?? "Let's keep our chat on schoolwork. What are you working on right now?",
      });
    } catch (err) {
      dispatch({ type: "tutorReply", text: friendlyError(err) });
    }
  }

  function saveAi(next: AiSettings) {
    saveAiSettings(next);
    setAi(next);
  }

  const hintsLeft = step ? step.hints.length - s.hintsUsed : 0;
  const totalStars = s.results.reduce((a, r) => a + r.stars, 0);
  const weak = s.results.filter((r) => r.stars < 3).map((r) => r.title);
  const nextStep = steps[s.idx + 1];

  return (
    <div className="app">
      <Sidebar
        subjects={subjects}
        activeId={s.subjectId}
        points={s.progress.points}
        badges={s.progress.badges}
        gamification={gamification}
        onPick={start}
        onHome={() => dispatch({ type: "home" })}
      />

      <main className="main">
        <header className="header">
          <div>
            <div className="kicker">{subject ? subject.kicker : `Grade ${curriculum.grade} · ${curriculum.subjects.length} classes`}</div>
            <h1>{subject ? `${subject.short}: ${subject.unit}` : "Tutor me"}</h1>
          </div>
          <div className="header-right">
            {subject && (
              <div className="levels" aria-label="Lesson progress">
                <span>Level</span>
                {steps.map((st, i) => {
                  const done = i < s.results.length;
                  const cur = i === s.idx && s.phase !== "results" && !done;
                  return (
                    <span
                      key={i}
                      className={`level-pill ${done ? "done" : cur ? "current" : ""}`}
                      aria-label={`Question ${i + 1}, level ${st.level}${done ? ", done" : cur ? ", current" : ""}`}
                    >
                      {st.level}
                    </span>
                  );
                })}
              </div>
            )}
            <div className="chips">
              <button className={`ai-button ${client ? "on" : ""}`} onClick={() => setAiOpen(true)} aria-haspopup="dialog">
                <span className="dot" aria-hidden="true" />
                AI tutor: {client ? "on" : "off"}
              </button>
              <span className={`chip chip-points ${pop ? "pop" : ""}`} data-testid="points">
                <Star />
                {s.progress.points} pts
              </span>
              <span className="chip chip-streak" data-testid="streak">
                <Flame />
                Streak {s.progress.streak}
              </span>
            </div>
          </div>
        </header>
        <div className="disclaimer">Ponder can make mistakes. If something seems off, check with your teacher.</div>

        <div className="chat-wrap">
          <div className="chat">
            {s.phase === "welcome" && (
              <>
                <div className="msg tutor">
                  <span className="avatar" aria-hidden="true">
                    P
                  </span>
                  <div className="bubble welcome">
                    <p>Hi! I'm Ponder, your study buddy for 7th grade. I won't just tell you answers. We'll figure things out together:</p>
                    <ol>
                      <li>I'll ask you one question.</li>
                      <li>You explain your thinking.</li>
                      <li>I'll ask a follow-up question.</li>
                      <li>If you're stuck, I'll give you a hint, one small step at a time.</li>
                      <li>We'll gradually move to harder problems, like the ones on your tests.</li>
                    </ol>
                    <p>
                      You earn points for every answer: {gamification.points.correct} for getting it right, +{gamification.points.firstTry} for getting it on
                      your first try, +{gamification.points.noHints} for not needing a hint, and +{gamification.points.explained} for explaining your
                      thinking. Get 3 in a row with no hints for a streak bonus, and climb the ranks from {gamification.ranks[0].name} to{" "}
                      {gamification.ranks[gamification.ranks.length - 1].name}.
                    </p>
                    <p style={{ fontWeight: 600 }}>What are we working on today?</p>
                  </div>
                </div>
                <div className="quick-replies">
                  {subjects.map((x) => (
                    <button key={x.id} className="quick-reply" style={{ borderColor: x.color, color: x.color }} onClick={() => start(x)}>
                      {x.short}: {x.unit}
                    </button>
                  ))}
                </div>
              </>
            )}

            <div className="log" role="log" aria-live="polite" aria-label="Conversation with Ponder">
              {s.msgs.map((m) => (
                <Bubble key={m.id} m={m} />
              ))}
            </div>
            {s.pending && (
              <div className="msg tutor">
                <span className="avatar" aria-hidden="true">
                  P
                </span>
                <div className="bubble">
                  <span className="text typing">Ponder is thinking…</span>
                </div>
              </div>
            )}

            {s.phase === "ask" && step && (
              <div className="card" key={`card-${s.subjectId}-${s.idx}`}>
                <div className="card-top">
                  <span className="card-title">Your answer</span>
                  <span className="muted-sm">{hintsLeft > 0 ? `${hintsLeft} hint${hintsLeft === 1 ? "" : "s"} available` : "No hints left. Give it your best try!"}</span>
                </div>
                {step.kind === "choice" ? (
                  <div className="choices" role="radiogroup" aria-label="Choices">
                    {step.choices.map((c, i) => (
                      <button key={c} className="choice" role="radio" aria-checked={s.picked === c} onClick={() => dispatch({ type: "pick", choice: c })}>
                        <span className="radio" aria-hidden="true" />
                        <span>
                          <b>{LETTERS[i]}.</b> {c}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="field">
                    <label htmlFor="num-answer" className="muted-sm" style={{ fontSize: 14 }}>
                      Type a number
                    </label>
                    <div className="num-row">
                      {step.prefix && <span aria-hidden="true">{step.prefix}</span>}
                      <input
                        id="num-answer"
                        className="num-input"
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder="?"
                        value={s.numVal}
                        onChange={(e) => dispatch({ type: "setNum", value: e.target.value })}
                        onKeyDown={(e) => e.key === "Enter" && check()}
                      />
                      {step.suffix && <span aria-hidden="true">{step.suffix}</span>}
                    </div>
                  </div>
                )}
                <div className="field">
                  <label htmlFor="why" className="field-label">
                    Why do you think so?
                  </label>
                  <textarea
                    id="why"
                    rows={3}
                    placeholder="Explain your thinking in your own words…"
                    value={s.why}
                    onChange={(e) => dispatch({ type: "setWhy", value: e.target.value })}
                  />
                </div>
                <div className="actions">
                  <button className="btn btn-primary" onClick={check} disabled={checking}>
                    Check my answer
                  </button>
                  <button className="btn btn-hint" onClick={() => dispatch({ type: "hint" })} disabled={hintsLeft <= 0}>
                    I'm stuck, give me a hint
                  </button>
                </div>
              </div>
            )}

            {s.phase === "explain" && (
              <div className="card">
                <label htmlFor="why2" className="field-label">
                  Explain your thinking
                </label>
                <textarea
                  id="why2"
                  rows={3}
                  placeholder="How did you figure it out?"
                  value={s.why}
                  onChange={(e) => dispatch({ type: "setWhy", value: e.target.value })}
                />
                <div>
                  <button className="btn btn-primary" onClick={() => dispatch({ type: "sendWhy" })}>
                    Send my thinking
                  </button>
                </div>
              </div>
            )}

            {s.phase === "reflect" && (
              <div className="next-row">
                <button className="btn btn-primary" onClick={() => dispatch({ type: "next" })}>
                  {nextStep ? `Next question (Level ${nextStep.level})` : "See my results"}
                </button>
              </div>
            )}

            {s.phase === "results" && subject && (
              <section className="card results" aria-label="Session results">
                <div className="card-top">
                  <h2>Session results</h2>
                  <span className="results-total" data-testid="results-total">
                    {totalStars} of {s.results.length * 3} stars · +{s.lessonPts} points
                  </span>
                </div>
                <div className="result-rows">
                  {s.results.map((r, i) => (
                    <div key={i} className="result-row">
                      <span>
                        Level {r.level}: {r.title}
                      </span>
                      <span className="stars" role="img" aria-label={`${r.stars} out of 3 stars`}>
                        {"★".repeat(r.stars)}
                        {"☆".repeat(3 - r.stars)}
                      </span>
                    </div>
                  ))}
                </div>
                {s.newBadges.length > 0 && (
                  <div className="new-badges">
                    <strong>New badges:</strong>
                    {s.newBadges.map((id) => {
                      const b = gamification.badges.find((x) => x.id === id);
                      return (
                        <span key={id} className="new-badge">
                          {b ? `${b.name}: ${b.why}` : id}
                        </span>
                      );
                    })}
                  </div>
                )}
                <p className="review">
                  {weak.length
                    ? `Review before your test: ${weak.join(", ")}. Fewer hints next time means more stars.`
                    : "Perfect run, no hints needed. Try another subject, or practice again to lock it in."}
                </p>
                <div className="actions">
                  <button className="btn btn-primary" onClick={() => start(subject)}>
                    Practice again
                  </button>
                  <button className="btn btn-secondary" onClick={() => dispatch({ type: "home" })}>
                    Pick another subject
                  </button>
                </div>
              </section>
            )}
            <div ref={endRef} />
          </div>
        </div>

        <div className="askbar">
          <form onSubmit={sendAsk}>
            <label htmlFor="ask" className="sr-only">
              Ask Ponder a question
            </label>
            <input
              id="ask"
              className="ask-input"
              type="text"
              autoComplete="off"
              placeholder="Ask a question, or paste a problem from your homework…"
              value={askVal}
              onChange={(e) => setAskVal(e.target.value)}
            />
            <button type="submit" className="send" aria-label="Send" disabled={s.pending}>
              <Send />
            </button>
          </form>
          <span className="ask-note">Don't share personal information like your address or phone number.</span>
          {!client && (
            <span className="ai-tip">
              The AI tutor is off, so free questions get a simple reply.{" "}
              <button type="button" onClick={() => setAiOpen(true)}>
                A grown-up can turn it on
              </button>
              .
            </span>
          )}
        </div>
      </main>
      <AiSettingsDialog open={aiOpen} settings={ai} onSave={saveAi} onClose={() => setAiOpen(false)} />
    </div>
  );
}
