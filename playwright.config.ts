import { defineConfig } from "@playwright/test";

export default defineConfig({
  testMatch: "tests/*.spec.ts",
  timeout: 120000,
  expect: { timeout: 20000 },
  use: {
    baseURL: "http://127.0.0.1:3000",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
});
