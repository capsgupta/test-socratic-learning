import { expect, test, type Request } from "@playwright/test";

const KEY = "sk-ant-test-key";

test("a grown-up adds a key, then chat and feedback use the AI tutor", async ({ page }) => {
  const sent: Request[] = [];
  await page.route("https://api.anthropic.com/**", async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors() });
    sent.push(req);
    if (req.url().includes("/v1/models/")) {
      return route.fulfill({ status: 200, headers: cors(), json: { id: "claude-sonnet-5-5", type: "model" } });
    }
    const body = req.postDataJSON();
    const text = JSON.stringify(body).includes("json_schema")
      ? JSON.stringify({ feedback: "Thinking about quarters was a smart shortcut.", misconception: null, followUpQuestion: null })
      : "Good question. What do you already know about fractions?";
    return route.fulfill({
      status: 200,
      headers: cors(),
      json: { id: "msg_1", type: "message", role: "assistant", model: body.model, stop_reason: "end_turn", content: [{ type: "text", text }], usage: { input_tokens: 1, output_tokens: 1 } },
    });
  });

  await page.goto("./");
  await page.getByRole("button", { name: "AI tutor: off" }).click();
  await page.getByLabel("Anthropic API key").fill(KEY);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toHaveText("Key works. The AI tutor is on.");
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("button", { name: "AI tutor: on" })).toBeVisible();

  // Free chat during an open question.
  await page.getByRole("button", { name: "Math: Percents as Proportions" }).click();
  await page.getByLabel("Ask Ponder a question").fill("what is a fraction");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("What do you already know about fractions?")).toBeVisible();

  const chat = sent.find((r) => r.url().includes("/v1/messages"))!;
  const headers = await chat.allHeaders();
  expect(headers["x-api-key"] ?? headers["authorization"]).toMatch(new RegExp(`(^|Bearer )${KEY}$`));
  expect(headers["anthropic-dangerous-direct-browser-access"]).toBe("true");
  const chatBody = JSON.stringify(chat.postDataJSON());
  expect(chatBody).toContain("claude-sonnet-5-5");
  expect(chatBody).not.toContain('"answer"');

  // Feedback on an explanation replaces the authored praise.
  await page.getByRole("radio", { name: "B. 1/4", exact: true }).click();
  await page.getByLabel("Why do you think so?").fill("Four quarters make a dollar.");
  await page.getByRole("button", { name: "Check my answer" }).click();
  await expect(page.getByText("Thinking about quarters was a smart shortcut.")).toBeVisible();

  // The key survives a reload and can be removed.
  await page.reload();
  await page.getByRole("button", { name: "AI tutor: on" }).click();
  await page.getByRole("button", { name: "Remove key" }).click();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("button", { name: "AI tutor: off" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("ponder.anthropicKey"))).toBeNull();
});

test("a bad key shows a clear message and the lessons still work", async ({ page }) => {
  await page.route("https://api.anthropic.com/**", (route) =>
    route.request().method() === "OPTIONS"
      ? route.fulfill({ status: 204, headers: cors() })
      : route.fulfill({ status: 401, headers: cors(), json: { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } } }),
  );
  await page.goto("./");
  await page.getByRole("button", { name: "AI tutor: off" }).click();
  await page.getByLabel("Anthropic API key").fill("sk-ant-wrong");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toContainText("That key didn't work");
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("button", { name: "AI tutor: off" })).toBeVisible();
});

function cors() {
  return { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
}
