import path from "node:path";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// Pure lib/ modules run in plain Node; component tests opt into jsdom with
// a `// @vitest-environment jsdom` pragma at the top of the file.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "node",
    // Vitest is the default runner for new unit tests: it owns
    // `src/**/*.test.{ts,tsx}` outside `__tests__` dirs; Jest owns
    // `**/__tests__/**` and `**/*.spec.*` (see jest.config.js).
    include: ["src/**/*.test.{ts,tsx}"],
    exclude: ["**/node_modules/**", "**/dist/**", "src/**/__tests__/**", "src/**/*.spec.{ts,tsx,js,jsx}"],
    setupFiles: ["./vitest.setup.ts"],
    restoreMocks: true,
    // userEvent-driven component tests can take a few seconds each when
    // every file runs in parallel on a busy CI runner.
    testTimeout: 15_000,
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
});