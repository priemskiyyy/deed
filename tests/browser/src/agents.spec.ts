import type { Page } from "@playwright/test";
import { listArchived } from "src/listArchived";
import { expect, test } from "src/page.fixture";

// The real WebMCP of Chrome. The agent is this script, and it has only what Chrome gives to one.

const listTools = (page: Page) =>
  page.evaluate(async () =>
    (await document.modelContext.getTools()).map(({ name }) => name).sort(),
  );

/** Uses a tool, and gives up after `patience`. */
const ask = (page: Page, name: string, input: object, patience = 10_000) =>
  page.evaluate(
    async ([name, input, patience]) => {
      const tools = await document.modelContext.getTools();
      const tool = tools.find((one) => one.name === name);
      const ending = new AbortController();

      if (tool === undefined) {
        return "There is no such tool.";
      }

      setTimeout(() => {
        ending.abort();
      }, patience);

      try {
        // Chrome 159 takes an object. Chromium 153 makes a text of it, and reads that as JSON.
        const both = { ...input, toString: () => JSON.stringify(input) };

        const answer: unknown = JSON.parse(
          await document.modelContext.executeTool(tool, both, ending),
        );

        return answer;
      } catch (error) {
        return String(error);
      }
    },
    [name, input, patience] satisfies [string, object, number],
  );

test("an agent hears only what it may, and has to name the thing", async ({
  visit,
}) => {
  const page = await visit();

  expect(await listTools(page)).toEqual([
    "notes_archive",
    "notes_list",
    "notes_remove",
  ]);
  expect(await ask(page, "notes_list", {})).toEqual({
    status: "done",
    result: { notes: ["n1", "n2", "n3"] },
  });
  expect(await ask(page, "notes_archive", {})).toMatchObject({
    status: "invalid",
    selected: { note: "n1" },
  });
  expect(await ask(page, "notes_archive", { note: "n3" })).toEqual({
    status: "done",
  });
  expect(await listArchived(page)).toEqual(["n3"]);
  expect(await ask(page, "notes_archive", { note: "n3" })).toEqual({
    status: "unfit",
    why: "It is archived",
  });
  expect(
    await page.evaluate(async () => {
      const tools = await document.modelContext.getTools();

      return tools.find(({ name }) => name === "notes_list")?.annotations;
    }),
  ).toMatchObject({ readOnlyHint: true, untrustedContentHint: true });
});

test("an agent cannot delete alone, and takes its question along when it gives up", async ({
  visit,
}) => {
  const page = await visit();
  const question = page.getByRole("dialog", { name: "question" });
  const asked = ask(page, "notes_remove", { note: "n1" });

  await expect(question).toContainText("Delete n1 from webmcp");
  await question.getByRole("button", { name: "No" }).click();
  expect(await asked).toMatchObject({ status: "refused" });

  const tired = ask(page, "notes_remove", { note: "n2" }, 300);

  await expect(question).toContainText("Delete n2 from webmcp");
  await tired;
  await expect(question).toHaveCount(0);
  expect(await page.evaluate(() => window.app.world.gone.size)).toBe(0);
});

test("what an agent did can be taken back by a person", async ({ visit }) => {
  const page = await visit();
  const undo = page.getByRole("button", { name: "undo" });

  await ask(page, "notes_archive", { note: "n3" });
  await expect(undo).toHaveText("Archive");
  await undo.click();
  await expect(undo).toHaveCount(0);
  expect(await listArchived(page)).toEqual([]);
});

test("tools come and go with the rights, a click changes nothing, and the end takes them all", async ({
  visit,
}) => {
  const page = await visit();

  const changes = await page.evaluate(async () => {
    let count = 0;

    document.modelContext.addEventListener("toolchange", () => {
      count += 1;
    });
    window.turn.select("n2");
    window.app.deed.refresh();
    await new Promise((resolve) => {
      setTimeout(resolve, 100);
    });

    return count;
  });

  expect(changes).toBe(0);

  await page.evaluate(() => {
    window.app.world.isOwner = false;
    window.app.tell();
  });
  await expect
    .poll(() => listTools(page))
    .toEqual(["notes_archive", "notes_list"]);

  await page.evaluate(() => {
    window.agents.dispose();
  });
  await expect.poll(() => listTools(page)).toEqual([]);
});
