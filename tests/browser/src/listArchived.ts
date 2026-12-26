import type { Page } from "@playwright/test";

export const listArchived = (page: Page) =>
  page.evaluate(() => Array.from(window.app.world.archived).sort());
