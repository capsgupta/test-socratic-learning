import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const math = JSON.parse(readFileSync("Design/data/lessons.json", "utf8")).lessons.math as {
  kind: "choice" | "number";
  answer: string | number;
}[];

test("plays the full Math lesson with no mistakes and earns 110 points", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Tutor me" })).toBeVisible();
  await page.getByRole("button", { name: "Math: Percents as Proportions" }).click();
  await expect(page.getByRole("heading", { name: "Math: Percents as Proportions" })).toBeVisible();

  for (const [i, step] of math.entries()) {
    await expect(page.getByText(`Question ${i + 1} of ${math.length}`)).toBeVisible();
    if (step.kind === "choice") {
      await page.getByRole("radio", { name: String(step.answer) }).click();
    } else {
      await page.getByLabel("Type a number").fill(String(step.answer));
    }
    await page.getByLabel("Why do you think so?").fill("I worked it out step by step.");
    await page.getByRole("button", { name: "Check my answer" }).click();
    const next = i + 1 < math.length ? /Next question/ : "See my results";
    await page.getByRole("button", { name: next }).click();
  }

  await expect(page.getByTestId("results-total")).toHaveText("12 of 12 stars · +110 points");
  await expect(page.getByTestId("points")).toHaveText("110 pts");
  for (const badge of ["First Lesson", "No-Hint Hero", "Hot Streak"]) {
    await expect(page.locator(".new-badges")).toContainText(badge);
  }
});

test("a wrong answer gets a nudge, a hint can be used, and progress persists", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Math: Percents as Proportions" }).click();
  await page.getByRole("radio", { name: "A. 1/2", exact: true }).click();
  await page.getByRole("button", { name: "Check my answer" }).click();
  await expect(page.getByText("Think about it")).toBeVisible();
  await page.getByRole("button", { name: "I'm stuck, give me a hint" }).click();
  await expect(page.getByText("Hint 1 of 3")).toBeVisible();
  await expect(page.getByText("2 hints available")).toBeVisible();

  await page.getByRole("radio", { name: "B. 1/4", exact: true }).click();
  await page.getByRole("button", { name: "Check my answer" }).click();
  await page.getByLabel("Explain your thinking").fill("Four quarters make a dollar.");
  await page.getByRole("button", { name: "Send my thinking" }).click();
  await expect(page.getByText("+15 points")).toBeVisible();

  await page.reload();
  await expect(page.getByTestId("points")).toHaveText("15 pts");
});

test("works on a 390px phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await page.getByRole("button", { name: "Science: Photosynthesis" }).click();
  await expect(page.getByRole("radio", { name: /The soil/ })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
