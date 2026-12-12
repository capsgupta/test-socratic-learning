import { z } from "zod";

const stepBase = {
  level: z.number().int().min(1).max(3),
  title: z.string().min(1),
  q: z.string().min(1),
  nudge: z.string().min(1),
  hints: z.array(z.string().min(1)).min(1).max(3),
  ask: z.string().min(1),
  praise: z.string().min(1),
  bridge: z.string().min(1),
  prefix: z.string().optional(),
  suffix: z.string().optional(),
};

/** A step as authored in Design/data/lessons.json, including its answer. Build-time only. */
export const AuthoredStep = z.discriminatedUnion("kind", [
  z.object({ ...stepBase, kind: z.literal("choice"), choices: z.array(z.string()).min(2).max(4), answer: z.string() }),
  z.object({ ...stepBase, kind: z.literal("number"), answer: z.number() }),
]);
export type AuthoredStep = z.infer<typeof AuthoredStep>;

export const AuthoredLessons = z.object({ lessons: z.record(z.array(AuthoredStep).min(1)) });

/** A step as shipped to the browser: the answer is replaced by a salted hash. */
export const PublicStep = z.discriminatedUnion("kind", [
  z.object({ ...stepBase, kind: z.literal("choice"), choices: z.array(z.string()).min(2).max(4), salt: z.string(), answerHash: z.string() }),
  z.object({ ...stepBase, kind: z.literal("number"), salt: z.string(), answerHash: z.string() }),
]);
export type PublicStep = z.infer<typeof PublicStep>;

export const PublicLessons = z.record(z.array(PublicStep).min(1));
export type PublicLessons = z.infer<typeof PublicLessons>;

export const Gamification = z.object({
  points: z.object({
    correct: z.number(),
    firstTry: z.number(),
    noHints: z.number(),
    explained: z.number(),
    streakBonusEvery: z.number().int().positive(),
    streakBonus: z.number(),
  }),
  ranks: z.array(z.object({ min: z.number(), name: z.string() })).min(1),
  badges: z.array(z.object({ id: z.string(), name: z.string(), why: z.string() })),
});
export type Gamification = z.infer<typeof Gamification>;

const Unit = z
  .object({
    title: z.string(),
    when: z.string().optional(),
    source: z.string().optional(),
    quiz: z.string().nullable().optional(),
    test: z.string().nullable().optional(),
    current: z.boolean().optional(),
  })
  .passthrough();

export const Subject = z
  .object({
    id: z.string(),
    short: z.string(),
    initial: z.string(),
    color: z.string(),
    unit: z.string(),
    kicker: z.string(),
    name: z.string(),
    units: z.array(Unit),
    policy: z.string().optional(),
  })
  .passthrough();
export type Subject = z.infer<typeof Subject>;

export const Curriculum = z.object({
  grade: z.number(),
  school: z.string(),
  subjects: z.array(Subject),
});
export type Curriculum = z.infer<typeof Curriculum>;
