import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",

  fullyParallel: true,

  reporter: "html",

  use: {
    baseURL: "http://localhost:5173",
    trace: "on-first-retry",
  },

  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],

  webServer: [
    {
      command: "npm run dev",
      url: "http://localhost:5173",
      name: "Frontend",
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      command: ".venv/bin/fastapi dev app/main.py",
      cwd: "../backend",
      url: "http://127.0.0.1:8000/health",
      name: "Backend",
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
});
