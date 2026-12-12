/**
 * Turns Design/data/lessons.json into src/generated/lessons.json for the browser.
 * Each answer is replaced by a salted SHA-256 hash, so the answer text never ships
 * in the page. (GitHub Pages has no server, so this is the closest we can get.)
 */
import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { hashAnswer, normalizeAnswer } from "../src/lib/engine/answer";
import { AuthoredLessons, PublicLessons, type PublicStep } from "../src/lib/schema";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const src = resolve(root, "Design/data/lessons.json");
const out = resolve(root, "src/generated/lessons.json");

const authored = AuthoredLessons.parse(JSON.parse(readFileSync(src, "utf8")));
const pub: Record<string, PublicStep[]> = {};

for (const [subject, steps] of Object.entries(authored.lessons)) {
  pub[subject] = [];
  for (const [i, step] of steps.entries()) {
    const where = `${subject} step ${i + 1}`;
    if (step.kind === "choice" && !step.choices.includes(step.answer)) {
      throw new Error(`${where}: answer is not one of the choices`);
    }
    const normalized = normalizeAnswer(step.kind, step.answer);
    if (normalized === null) throw new Error(`${where}: answer can't be normalized`);
    const salt = randomBytes(12).toString("hex");
    const { answer: _answer, ...rest } = step;
    void _answer;
    pub[subject].push({ ...rest, salt, answerHash: await hashAnswer(salt, normalized) });
  }
}

PublicLessons.parse(pub);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(pub, null, 2) + "\n");
console.log(`Wrote ${out} (${Object.values(pub).flat().length} steps, answers hashed)`);
