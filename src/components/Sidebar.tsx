import { upcoming, type UpcomingItem } from "../lib/data";
import { rankFor } from "../lib/engine/scoring";
import type { Gamification, Subject } from "../lib/schema";
import { Logo, Star } from "./icons";

interface Props {
  subjects: Subject[];
  activeId: string | null;
  points: number;
  badges: string[];
  gamification: Gamification;
  onPick: (s: Subject) => void;
  onHome: () => void;
}

function shortDate(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function Sidebar({ subjects, activeId, points, badges, gamification, onPick, onHome }: Props) {
  const rank = rankFor(points, gamification.ranks);
  const items: UpcomingItem[] = upcoming(new Date());
  return (
    <aside className="sidebar">
      <button className="brand" onClick={onHome}>
        <Logo />
        <span>
          <span className="brand-name">Ponder</span>
          <span className="brand-tag">Think it through, together</span>
        </span>
      </button>

      <nav aria-label="Subjects">
        <div className="section-label">Your 7th grade classes</div>
        <div className="subject-list">
          {subjects.map((s) => {
            const on = s.id === activeId;
            return (
              <button
                key={s.id}
                className="subject-row"
                aria-current={on ? "true" : undefined}
                style={on ? { borderColor: s.color } : undefined}
                onClick={() => onPick(s)}
              >
                <span className="subject-tile" style={{ background: s.color }} aria-hidden="true">
                  {s.initial}
                </span>
                <span className="subject-text">
                  <span className="subject-name">{s.short}</span>
                  <span className="subject-unit">{s.unit}</span>
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <div className="sidebar-extra">
        <section className="rank-card" aria-label="Your points">
          <div className="rank-top">
            <span className="label">Your rank</span>
            <span className="pts">{points} pts</span>
          </div>
          <div className="rank-name">
            <Star size={32} color="#F5C84C" />
            {rank.name}
          </div>
          <div className="rank-bar" role="progressbar" aria-label="Progress to next rank" aria-valuemin={0} aria-valuemax={100} aria-valuenow={rank.pct}>
            <div style={{ width: `${rank.pct}%` }} />
          </div>
          <span className="rank-next">{rank.nextLabel}</span>
          {badges.length > 0 && (
            <div className="badge-list">
              {badges.map((id) => (
                <span key={id} className="badge-pill">
                  {gamification.badges.find((b) => b.id === id)?.name ?? id}
                </span>
              ))}
            </div>
          )}
        </section>

        {items.length > 0 && (
          <section aria-label="Coming up">
            <div className="section-label">Coming up</div>
            <ul className="upcoming">
              {items.map((it) => (
                <li key={it.date + it.label}>
                  <span className="date" style={{ color: it.color }}>
                    {shortDate(it.date)}
                  </span>
                  <span>{it.label}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <div className="coach-note">
        Ponder is a coach, not a ghostwriter. It never writes your essays or hands over answers, so your work stays your own.
      </div>
    </aside>
  );
}
