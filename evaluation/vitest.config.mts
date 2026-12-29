import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["evaluation/**/*.eval.ts"], pool: "threads", testTimeout: 600_000 },
});
