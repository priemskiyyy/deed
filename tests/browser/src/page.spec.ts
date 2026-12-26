import { listArchived } from "src/listArchived";
import { expect, test } from "src/page.fixture";

test("a page of the server wakes up without a warning, a key works on what is selected, and undo takes it back", async ({
  visit,
}) => {
  const page = await visit();
  const undo = page.getByRole("button", { name: "undo" });

  await page.keyboard.press("e");
  await expect(undo).toHaveText("Archive");
  expect(await listArchived(page)).toEqual(["n1"]);

  await page.evaluate(() => {
    window.turn.select("n2");
  });
  // The first one is archived, so the row says when the key is about the second one.
  await expect(
    page.getByRole("button", { name: "notes.archive" }),
  ).toBeEnabled();
  await page.keyboard.press("e");
  await expect.poll(() => listArchived(page)).toEqual(["n1", "n2"]);

  await undo.click();
  await expect.poll(() => listArchived(page)).toEqual(["n1"]);
  await undo.click();
  await expect(undo).toHaveCount(0);
  expect(await listArchived(page)).toEqual([]);
});

test("a letter in a field is a letter, and what a component does is gone with it", async ({
  visit,
}) => {
  const page = await visit();
  const field = page.getByRole("textbox", { name: "find" });

  await page.keyboard.press("/");
  await expect(field).toBeFocused();
  await page.keyboard.type("bee");
  await expect(field).toHaveValue("bee");
  expect(await listArchived(page)).toEqual([]);

  await page.evaluate(() => {
    window.turn.show({ find: false, question: true });
  });
  await expect(page.getByRole("button", { name: "notes.find" })).toBeDisabled();
});

test("pressed three times it happens once, and only its own row renders", async ({
  visit,
}) => {
  const page = await visit();

  const second = page.getByRole("region", { name: "n2" }).getByRole("button");
  const third = page.getByRole("region", { name: "n3" }).getByRole("button");

  await page.evaluate(() => {
    window.seen.renders.length = 0;
    window.app.world.slow = 300;

    const button = document.querySelector('[aria-label="n2"] button');

    for (let count = 0; count < 3; count += 1) {
      button?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    }
  });

  await expect(second).toBeDisabled();
  await expect(third).toBeEnabled();
  await expect.poll(() => listArchived(page)).toEqual(["n2"]);

  const { calls, rows } = await page.evaluate(() => ({
    calls: window.app.world.calls,
    rows: window.seen.renders.filter((name) => name !== "menu"),
  }));

  expect(calls).toBe(1);
  expect(new Set(rows)).toEqual(new Set(["n2"]));
});

test("the menu renders when it says something else, and not before", async ({
  visit,
}) => {
  const page = await visit();

  await page.evaluate(() => {
    window.seen.renders.length = 0;
    window.app.tell();
    window.app.tell();
  });
  expect(await page.evaluate(() => window.seen.renders)).toEqual([]);

  await page.evaluate(() => {
    window.app.world.isOwner = false;
    window.app.tell();
  });
  await expect(
    page.getByRole("button", { name: "notes.remove" }),
  ).toHaveAttribute("title", "Only the owner");

  await page.evaluate(() => {
    window.app.world.language = "uk";
    window.app.tell();
  });
  await expect(page.getByRole("button", { name: "notes.archive" })).toHaveText(
    "Архівувати",
  );
  await expect(
    page.getByRole("region", { name: "n1" }).getByRole("button"),
  ).toHaveText("Архівувати");
});

test("choices of a component are rows, and new ones come by themselves", async ({
  visit,
}) => {
  const page = await visit();
  const at = page.getByRole("status", { name: "at" });

  await page.getByRole("button", { name: "notes.open:n2" }).click();
  await expect(at).toHaveText("n2");

  await page.evaluate(() => {
    window.turn.open(["n1", "n2", "n3"]);
  });
  await page.getByRole("button", { name: "notes.open:n3" }).click();
  await expect(at).toHaveText("n3");
});

test("what is final asks first, and when nobody can be asked any more, it is a no", async ({
  visit,
}) => {
  const page = await visit();
  const remove = page.getByRole("button", { name: "notes.remove" });
  const question = page.getByRole("dialog", { name: "question" });
  const listGone = () => page.evaluate(() => Array.from(window.app.world.gone));

  await remove.click();
  await expect(question).toContainText("Delete n1 from menu");
  await question.getByRole("button", { name: "No" }).click();
  await expect(question).toHaveCount(0);

  await remove.click();
  await expect(question).toBeVisible();
  await page.evaluate(() => {
    window.turn.show({ find: true, question: false });
  });
  await expect
    .poll(() => page.evaluate(() => window.app.deed.question()))
    .toBe(null);
  expect(await listGone()).toEqual([]);

  await page.evaluate(() => {
    window.turn.show({ find: true, question: true });
  });
  await remove.click();
  await question.getByRole("button", { name: "Yes" }).click();
  await expect.poll(listGone).toEqual(["n1"]);
});
