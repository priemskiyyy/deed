import { action } from "src/action";
import { Deed } from "src/Deed";
import { createNotes } from "src/Deed.fixture";
import type { Actions } from "src/types/Actions";
import { describe, expect, test, vi } from "vitest";
import { z } from "zod";

test("a row for each choice, with what it is called and why not", async () => {
  const { deed, now } = createNotes();

  expect(
    deed.offers().map(({ id, title, state, keys }) => [id, title, state, keys]),
  ).toEqual([
    ["notes.archive", "Archive", "incomplete", "E"],
    ["notes.merge", "Merge", "incomplete", "3"],
    ["notes.remove", "Delete for good", "incomplete", null],
    ["notes.find", "Find", "absent", "/"],
    ["theme.set:dark", "Use dark", "ready", null],
    ["theme.set:system", "Use system", "ready", null],
  ]);

  const [, , , , dark] = deed.offers();

  expect(dark?.keywords).toEqual(["colour"]);

  // At once, so that a click may still open a window or move the focus.
  const running = dark?.run();

  expect(now.theme).toBe("dark");
  await running;
});

test("after a choice, the others are there", async () => {
  const { deed } = createNotes();

  await deed
    .offers()
    .find(({ id }) => id === "theme.set:dark")
    ?.run();

  expect(
    deed
      .offers()
      .slice(-2)
      .map(({ id }) => id),
  ).toEqual(["theme.set:light", "theme.set:system"]);
});

test("the same list for as long as nothing changed", () => {
  const { deed, now } = createNotes();
  const before = deed.offers();

  expect(deed.offers()).toBe(before);

  deed.refresh();

  expect(deed.offers()).toBe(before);

  now.user = { id: "bob", isOwner: false };

  expect(deed.offers()[0]?.state).toBe("denied");
});

test("only the row that changed is a new one", () => {
  const { deed, now } = createNotes();
  const before = deed.offers();

  now.user = { id: "bob", isOwner: false };

  const after = deed.offers();

  expect(after[0]).not.toBe(before[0]);
  expect(after.slice(1).map((row, index) => row === before[index + 1])).toEqual(
    [true, true, true, true, true],
  );
});

test("a choice that is gone is gone, and one with other words is a new one", () => {
  const now = { ids: ["1", "2"], word: "a" };

  const deed = new Deed({
    actions: {
      notes: {
        open: action({
          title: () => "Open",
          input: z.object({ note: z.string() }),
          keywords: () => [now.word],
          choices: () =>
            now.ids.map((note) => ({ id: note, title: note, input: { note } })),
          run: () => {},
        }),
      },
    },
  });

  expect(deed.offers().map(({ title }) => title)).toEqual(["1", "2"]);

  now.ids = ["1"];

  expect(deed.offers().map(({ title }) => title)).toEqual(["1"]);

  now.word = "b";

  expect(deed.offers()[0]?.keywords).toContain("b");
});

test("a row that stays runs what its choice is now", async () => {
  const got: string[] = [];
  let document = "bees";

  const deed = new Deed({
    actions: {
      documents: {
        open: action({
          title: () => "Open",
          input: z.object({ document: z.string() }),
          choices: () => [
            { id: "last", title: "The last", input: { document } },
          ],
          run: ({ document }) => got.push(document),
        }),
      },
    },
  });

  const [before] = deed.offers();

  document = "ants";

  const [after] = deed.offers();

  await after?.run();

  expect(after).not.toBe(before);
  expect(got).toEqual(["ants"]);
});

test("choices from a component, such as documents that were read", async () => {
  const said: string[] = [];
  let titles = ["Bees"];

  const deed = new Deed({
    actions: {
      documents: {
        open: action({
          title: () => "Open",
          icon: "book",
          input: z.object({ document: z.string() }),
        }),
      },
    },
  });

  const stop = deed.do.documents.open.on({
    run: ({ document }) => said.push(document),
    choices: () =>
      titles.map((title) => ({
        id: title,
        title,
        keywords: ["insect"],
        input: { document: title },
      })),
  });

  titles = ["Bees", "Ants"];
  deed.refresh();
  await deed.offers()[1]?.run();

  expect(said).toEqual(["Ants"]);
  expect(deed.offers()[1]).toMatchObject({
    id: "documents.open:Ants",
    icon: "book",
    keywords: ["insect"],
  });

  stop();

  expect(deed.offers()).toMatchObject([
    { id: "documents.open", state: "absent" },
  ]);
});

test("what it watches, only while somebody listens", () => {
  let open = 0;
  let count = 0;
  const listeners = new Set<() => void>();

  const { deed, now } = createNotes({
    watch: [
      {
        subscribe: (listener) => {
          open += 1;
          listeners.add(listener);

          return () => {
            open -= 1;
            listeners.delete(listener);
          };
        },
      },
    ],
  });

  const before = deed.offers();

  now.user = { id: "bob", isOwner: false };

  const one = deed.subscribe(() => {
    count += 1;
  });

  const two = deed.subscribe(() => {});

  // It changed while nobody listened.
  expect(deed.offers()).not.toBe(before);

  for (const listener of listeners) {
    listener();
  }

  expect([open, count]).toEqual([1, 1]);

  one();
  one();

  expect(open).toBe(1);

  two();

  expect(open).toBe(0);
});

test("while somebody listens, nothing is asked again until something changed", () => {
  let asked = 0;

  const deed = new Deed({
    who: () => {
      asked += 1;

      return "ada";
    },
    actions: { a: { b: action({ title: () => "x", run: () => {} }) } },
  });

  deed.subscribe(() => {});
  deed.offers();
  deed.offers();

  expect(asked).toBe(1);

  deed.refresh();
  deed.offers();

  expect(asked).toBe(2);
});

test("each of its methods can be taken out, also one that a class of yours has instead", () => {
  class Loud<All extends Actions> extends Deed<All> {
    override known() {
      return [...super.known(), ...super.known()];
    }
  }

  const loud = new Loud(createNotes().deed.options);

  expect(loud.known().length).toBe(12);

  const names = Object.getOwnPropertyNames(Deed.prototype).filter(
    (name) => name !== "constructor",
  );

  expect(names.length).toBe(14);
  expect(Object.keys(loud)).toEqual(expect.arrayContaining(names));
});

test("its parts can be taken out", () => {
  const { deed } = createNotes();
  const { select, selected, offers, last, question, known } = deed;

  select({ note: "1" });

  expect(selected()).toEqual({ note: "1" });
  expect(offers()[0]?.state).toBe("ready");
  expect([last(), question(), known().length]).toEqual([null, null, 6]);
  expect(Object.keys(deed.do.theme)).toEqual(["set"]);
});

test("one component knows the choices, and another one does it", async () => {
  const { deed } = createNotes();
  const did: string[] = [];

  deed.do.theme.set.on({
    run: ({ theme }) => {
      did.push(theme);
    },
  });
  deed.do.theme.set.on({
    choices: () => [
      { id: "s", title: "As the system", input: { theme: "system" } },
    ],
  });

  const row = deed.offers().find(({ action }) => action === "theme.set");

  expect(row?.title).toBe("As the system");
  await row?.run();
  expect(did).toEqual(["system"]);
});

test("what changes while the menu is read is in it the next time", () => {
  let rows: string[] = [];

  const watch = {
    subscribe: (listener: () => void) => {
      tell = listener;

      return () => {};
    },
  };

  let tell = () => {};

  const deed = new Deed({
    watch: [watch],
    actions: {
      notes: {
        count: action({ title: () => `${rows.length} notes`, run: () => {} }),
        open: action({
          title: () => "Open",
          input: z.object({ note: z.string() }),
          choices: () => {
            // A cache that reads once somebody looks.
            if (rows.length === 0) {
              rows = ["1"];
              tell();
            }

            return rows.map((id) => ({ id, title: id, input: { note: id } }));
          },
          run: () => {},
        }),
      },
    },
  });

  deed.subscribe(() => {});
  deed.offers();

  expect(deed.offers().map(({ title }) => title)).toEqual(["1 notes", "1"]);
});

test("whoever listens twice and leaves once still hears", () => {
  const { deed } = createNotes();
  const listener = vi.fn();
  const leave = deed.subscribe(listener);
  const leaveAgain = deed.subscribe(listener);

  leave();
  leave();
  deed.refresh();
  expect(listener).toHaveBeenCalledTimes(1);

  leaveAgain();
  deed.refresh();
  expect(listener).toHaveBeenCalledTimes(1);
});

describe("keys that somebody chose", () => {
  test("every button and row shows them, and they can be taken away", () => {
    const chosen = new Map<string, string | null>([
      ["a.b", "Shift+B"],
      ["a.c", null],
    ]);

    const deed = new Deed({
      keys: (id, keys) => {
        if (chosen.has(id)) {
          return chosen.get(id) ?? null;
        }

        return keys;
      },
      actions: {
        a: {
          b: action({ title: () => "b", keys: "B" }),
          c: action({ title: () => "c", keys: "C" }),
          d: action({ title: () => "d", keys: "D" }),
          e: action({ title: () => "e" }),
        },
      },
    });

    expect(deed.offers().map(({ keys }) => keys)).toEqual([
      "Shift+B",
      null,
      "D",
      null,
    ]);
    expect(deed.do.a.b.look().keys).toBe("Shift+B");

    chosen.delete("a.b");

    expect(deed.do.a.b.look().keys).toBe("B");
  });

  test("where that breaks, the keys of the action stay", () => {
    const errors: unknown[] = [];

    const deed = new Deed({
      keys: () => {
        throw new Error("storage");
      },
      onError: (error) => errors.push(error),
      actions: { a: { b: action({ title: () => "b", keys: "B" }) } },
    });

    expect(deed.offers()[0]?.keys).toBe("B");
    expect(errors).toHaveLength(1);
  });
});
