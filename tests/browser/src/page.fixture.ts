import { expect, test as base } from "@playwright/test";
import type { Page } from "@playwright/test";

type Fixtures = {
  /** What the browser logged. Every test ends with none of it. */
  problems: string[];
  /** Opens the page and waits until it is awake. */
  visit: () => Promise<Page>;
};

export const test = base.extend<Fixtures>({
  problems: async ({ page }, use) => {
    const problems: string[] = [];

    page.on("console", (message) => {
      if (["error", "warning"].includes(message.type())) {
        problems.push(message.text());
      }
    });
    page.on("pageerror", (error) => problems.push(error.message));

    await use(problems);

    expect(problems).toEqual([]);
  },
  // Every test has the problems, also one that does not ask for them.
  visit: async ({ page, problems }, use) => {
    await use(async () => {
      problems.length = 0;
      await page.goto("/");
      await page.waitForFunction(() => "turn" in window);
      expect(await page.evaluate(() => window.seen.mismatches)).toEqual([]);

      return page;
    });
  },
});

export { expect };
