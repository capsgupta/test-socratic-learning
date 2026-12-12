import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  use: { baseURL: "http://localhost:4173/test-socratic-learning/", trace: "off" },
  webServer: {
    command: "npm run build && npx vite preview --port 4173 --strictPort",
    url: "http://localhost:4173/test-socratic-learning/",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
