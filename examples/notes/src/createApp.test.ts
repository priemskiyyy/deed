import { attack, stress } from "@priemskiyyy/deed/testing";
import { createApp } from "src/createApp";
import { expect, test } from "vitest";

const INPUTS = {
  "notes.archive": [{ note: "1" }, { note: "2" }],
  "notes.remove": { note: "3" },
};

test("every action is what it says it is", async () => {
  expect(
    await attack(createApp, {
      inputs: { ...INPUTS, "theme.set": { theme: "dark" } },
    }),
  ).toEqual([]);
});

test("no note is lost, whatever happens", async () => {
  const { broken } = await stress(createApp, {
    inputs: { ...INPUTS, "theme.set": { theme: "dark" } },
    laws: {
      "every note is somewhere": ({ notes }) =>
        notes.inbox.size + notes.archive.size + notes.removed.length === 3,
    },
  });

  expect(broken).toBe(null);
});
