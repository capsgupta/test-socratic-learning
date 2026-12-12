import curriculumJson from "../../Design/data/curriculum.json";
import gamificationJson from "../../Design/data/gamification.json";
import lessonsJson from "../generated/lessons.json";
import { Curriculum, Gamification, PublicLessons } from "./schema";

export const curriculum = Curriculum.parse(curriculumJson);
export const gamification = Gamification.parse(gamificationJson);
export const lessons = PublicLessons.parse(lessonsJson);

export const subjects = curriculum.subjects.filter((s) => lessons[s.id]?.length);

export interface UpcomingItem {
  date: string;
  label: string;
  color: string;
}

/** The next quiz/test dates after `today`, from the curriculum. */
export function upcoming(today: Date, count = 4): UpcomingItem[] {
  const todayIso = today.toISOString().slice(0, 10);
  const items: UpcomingItem[] = [];
  for (const s of curriculum.subjects) {
    for (const u of s.units) {
      for (const kind of ["quiz", "test"] as const) {
        const date = u[kind];
        if (date && date > todayIso) items.push({ date, label: `${s.short} ${kind}: ${u.title}`, color: s.color });
      }
    }
  }
  return items.sort((a, b) => a.date.localeCompare(b.date)).slice(0, count);
}
