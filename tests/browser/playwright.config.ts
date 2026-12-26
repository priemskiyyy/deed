import { defineConfig, devices } from "@playwright/test";

const isInCi = process.env["CI"] !== undefined;

// For a machine that has a Chrome already, and may not download another.
const executablePath = process.env["DEED_CHROME"];

export default defineConfig({
  testDir: "src",
  outputDir: "../../.artifacts/browser-results",
  forbidOnly: isInCi,
  fullyParallel: true,
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:4174", trace: "off" },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // WebMCP is behind a flag, and only Chrome has it.
        launchOptions: {
          args: ["--enable-experimental-web-platform-features"],
          ...(executablePath !== undefined && { executablePath }),
        },
      },
    },
    {
      name: "firefox",
      testIgnore: "agents.spec.ts",
      use: devices["Desktop Firefox"],
    },
    {
      name: "webkit",
      testIgnore: "agents.spec.ts",
      use: devices["Desktop Safari"],
    },
  ],
  webServer: {
    command: "node tests/browser/server.mjs",
    cwd: "../..",
    url: "http://127.0.0.1:4174",
    timeout: 20_000,
    reuseExistingServer: !isInCi,
  },
});
