import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

process.loadEnvFile(".env.local");

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { include: ["tests/*.test.ts"], fileParallelism: false, testTimeout: 30_000, hookTimeout: 30_000,
    env: { SANDBOX: "false", HOSTED: "false", TRIGGER_SECRET_KEY: "", STRIPE_TEST_API: "12111", SLACK_TEST_API: "http://127.0.0.1:12199/slack/", CAL_TEST_API: "http://127.0.0.1:12200", APP_URL: "https://app.example" } },
});
