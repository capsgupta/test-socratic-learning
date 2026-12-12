/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// GitHub Pages serves the site from /<repo-name>/.
export default defineConfig({
  base: process.env.BASE_PATH ?? "/test-socratic-learning/",
  plugins: [react()],
  test: { include: ["tests/**/*.test.ts"] },
});
