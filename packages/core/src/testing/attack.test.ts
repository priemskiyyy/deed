import { type } from "arktype";
import { action } from "src/action";
import { Deed } from "src/Deed";
import { createNotes } from "src/Deed.fixture";
import { attack } from "src/testing/attack";
import { explainOutcome } from "src/testing/attack/explainOutcome";
import { listOpenParts } from "src/testing/attack/listOpenParts";
import { endSentence } from "src/testing/endSentence";
import type { Actions } from "src/types/Actions";
import type { AnyApp } from "src/types/testing/AnyApp";
import { describe, expect, test } from "vitest";
import { z } from "zod";

const createApp = () => createNotes();

const inputs = {
  "list.c": { id: "1" },
  "list.at": { at: new Date(0) },
};

/** Attacks one group of actions that share a list of texts. */
const attackList = (create: (all: string[]) => Actions[string]) =>
  attack(
    (): AnyApp => {
      const all = ["a"];

      return {
        deed: new Deed({ actions: { list: create(all) } }),
        state: () => all,
      };
    },
    { inputs },
  );

describe("notes", () => {
  test("a good app", async () => {
    expect(
      await attack(createApp, {
        inputs: {
          "notes.archive": { note: "1" },
          "notes.merge": { note: "3" },
          "notes.remove": { note: "1" },
          "theme.set": { theme: "dark" },
        },
      }),
    ).toEqual([]);
  });

  test("of some inputs every one is tried, and an empty list says nothing", async () => {
    const apps: ReturnType<typeof createNotes>[] = [];

    const found = await attack(
      () => {
        const app = createNotes();

        apps.push(app);

        return app;
      },
      {
        inputs: {
          "notes.archive": [{ note: "1" }, { note: "2" }],
          "notes.merge": { note: "3" },
          "notes.remove": [],
          "theme.set": { theme: "dark" },
        },
      },
    );

    expect(found).toEqual([
      '"notes.remove" was not tried. Give inputs["notes.remove"].',
    ]);
    expect(apps.flatMap(({ did }) => did)).toEqual(
      expect.arrayContaining(["archive 1 ada", "archive 2 ada"]),
    );
  });

  test("what was not tried is said, and an app may take a while to come", async () => {
    expect(
      await attack(async () => createNotes(), {
        inputs: {
          "notes.archive": { note: "1" },
          "notes.remove": { note: "1" },
          "theme.set": { theme: "dark" },
        },
      }),
    ).toEqual(['"notes.merge" was not tried. Give inputs["notes.merge"].']);
  });
});

describe("what is not what it says it is", () => {
  test("a reader that writes, and an undo that forgets something", async () => {
    expect(
      await attackList((all) => ({
        look: action({
          describe: "Looks at the list",
          kind: "read",
          output: z.object({}),
          run: () => {
            all.push("seen");

            return {};
          },
        }),
        add: action({
          title: () => "Add",
          run: () => {
            all.push("b", "c");
          },
          undo: () => all.pop(),
        }),
        cut: action({
          title: () => "Cut",
          run: () => {
            all.pop();
          },
          undo: () => {
            throw new Error("gone");
          },
        }),
      })),
    ).toEqual([
      '"list.look" says that it only reads, and it changes something.',
      'The undo of "list.add" does not bring everything back.',
      'The undo of "list.cut" fails: Error: gone.',
    ]);
  });

  test("it sees into a Map, a Set, and an object of a class", async () => {
    class Shelf {
      books = ["a"];
    }

    const attackState = <State>(
      create: () => State,
      change: (state: State) => unknown,
    ) =>
      attack((): AnyApp => {
        const state = create();

        return {
          state: () => state,
          deed: new Deed({
            actions: {
              a: {
                look: action({
                  title: () => "Look",
                  kind: "read",
                  run: () => {
                    change(state);
                  },
                }),
              },
            },
          }),
        };
      });

    const said = [
      '"a.look" says that it only reads, and it changes something.',
    ];

    expect(
      await attackState(
        () => new Map([["1", "a"]]),
        (map) => map.delete("1"),
      ),
    ).toEqual(said);
    expect(
      await attackState(
        () => new Set(["1"]),
        (set) => set.add("2"),
      ),
    ).toEqual(said);
    expect(
      await attackState(
        () => new Shelf(),
        ({ books }) => books.push("b"),
      ),
    ).toEqual(said);
    expect(
      await attackState(
        () => new Shelf(),
        ({ books }) => books.at(0),
      ),
    ).toEqual([]);
  });

  test("keys, names and words", async () => {
    expect(
      await attackList(() => ({
        a: action({ title: () => "Same", keys: "E", run: () => {} }),
        b: action({ title: () => "Same", keys: "e", run: () => {} }),
        c: action({
          describe: "Reads",
          kind: "read",
          input: z.object({ id: z.string() }),
          run: () => {},
        }),
        d: action({
          title: () => "Broken",
          run: () => {
            throw new Error("x");
          },
        }),
        e: action({ title: () => "Open", keys: "O" }),
        f: action({ title: () => "Other", keys: "O" }),
        g: action({
          describe: "Reads another thing",
          kind: "read",
          output: z.object({ n: z.number() }),
          run: (): unknown => ({}),
        }),
        h: action({
          title: () => {
            throw new Error("no words");
          },
          run: () => {},
        }),
      })),
    ).toEqual([
      '"e" is pressed for "list.a" and for "list.b".',
      '"list.a" and "list.b" are both called "Same".',
      'The title of "list.h" breaks: Error: no words.',
      '"list.c" says too little to an agent: "Reads".',
      '"list.c" is there to be read, and has no output. An agent hears only that it is done.',
      '"list_c" does not say to an agent what "id" is.',
      '"list.d" was not done: failed, Error: x.',
      expect.stringContaining(
        'The result of "list.g" does not fit its output: n:',
      ),
    ]);
  });

  test("why it was not done", async () => {
    expect(
      await attackList(() => ({
        denied: action({
          title: () => "a",
          can: () => "Not you",
          run: () => {},
        }),
        picky: action({
          title: () => "b",
          input: z.object({ at: z.number().default(0) }),
          when: () => "Not now",
          run: () => {},
        }),
      })),
    ).toEqual([
      '"list.denied" was not done: denied, Not you.',
      '"list.picky" was not done: unfit, Not now.',
    ]);
  });
});

describe("agents", () => {
  test("a schema that cannot be told", async () => {
    expect(
      await attackList(() => ({
        at: action({
          describe: "Moves everything there",
          kind: "change",
          input: z.object({ at: z.date() }),
          run: () => {},
        }),
        when: action({
          describe: "Tells the time",
          kind: "read",
          output: z.object({ at: z.date() }),
          run: () => ({ at: new Date(0) }),
        }),
      })),
    ).toEqual([
      expect.stringContaining(
        'No agent sees "list.at", because its input cannot be written as JSON Schema: Error: Date',
      ),
      expect.stringContaining('No agent sees "list.when", because its output'),
      expect.stringContaining('An agent cannot hear the result of "list.when"'),
    ]);
  });

  test("one of several shapes at the top", async () => {
    expect(
      await attackList(() => ({
        c: action({
          describe: "Opens one thing",
          kind: "change",
          input: z.union([
            z.object({ id: z.string() }),
            z.object({ name: z.string() }),
          ]),
          run: () => {},
        }),
      })),
    ).toEqual([
      '"list_c" asks an agent for one of several shapes, and Claude and OpenAI refuse the whole list because of it. Ask for one object, with the shapes in a field of it.',
    ]);
  });

  test("an output that lets anything out", async () => {
    expect(
      await attackList(() => ({
        look: action({
          describe: "Looks at everything",
          kind: "read",
          output: z.object({
            id: z.string(),
            meta: z.unknown(),
            notes: z.array(
              z.object({ more: z.record(z.string(), z.any()).optional() }),
            ),
            size: z.union([z.number(), z.any()]),
            tags: z.record(z.string(), z.string()),
          }),
          run: () => ({ id: "", meta: 1, notes: [], size: 1, tags: {} }),
        }),
      })),
    ).toEqual(
      ["result.meta", "result.notes[].more.*", "result.size"].map(
        (path) =>
          `The output of "list.look" does not say what "${path}" is. An agent hears a text or a number that is there, and nothing at all when it is an object. ArkType writes a date like that too, and that one is heard.`,
      ),
    );
  });
});

test("choices with one name, and one that has not enough", async () => {
  expect(
    await attackList(() => ({
      c: action({
        title: () => "Open",
        input: z.object({ id: z.string().min(1) }),
        choices: () => [
          { id: "a", title: "A", input: { id: "1" } },
          { id: "a", title: "B", input: { id: "" } },
        ],
        run: () => {},
      }),
    })),
  ).toEqual([
    'Two choices of "list.c" have the same id: "list.c:a".',
    'The input of the choice "list.c:a" does not fit "list.c".',
  ]);
});

test("without an input it takes its own rows, and rows that break are none", async () => {
  const list = (
    choices: () => { id: string; title: string; input: { theme: string } }[],
  ) =>
    attackList((all) => ({
      paint: action({
        title: () => "Theme",
        input: z.object({ theme: z.string() }),
        choices,
        run: ({ theme }) => {
          all.push(theme);

          if (theme === "blue") {
            throw new Error("no paint");
          }
        },
        undo: () => all.pop(),
      }),
    }));

  expect(
    await list(() => [
      { id: "red", title: "Red", input: { theme: "red" } },
      { id: "blue", title: "Blue", input: { theme: "blue" } },
    ]),
  ).toEqual(['"list.paint" was not done: failed, Error: no paint.']);
  expect(
    await list(() => {
      throw new Error("no rows");
    }),
  ).toEqual(['"list.paint" was not tried. Give inputs["list.paint"].']);
});

test("everything else that may come of it", async () => {
  const outcomes: [Parameters<typeof explainOutcome>[0], string][] = [
    [
      { status: "failed", error: new Error("offline") },
      "failed, Error: offline",
    ],
    [{ status: "invalid", issues: ["a", "b"] }, "invalid, a, b"],
    [{ status: "refused" }, "refused"],
  ];

  for (const [outcome, words] of outcomes) {
    expect(explainOutcome(outcome)).toBe(words);
  }
});

test("a part of an output that is simply true", () => {
  expect(
    listOpenParts({ type: "object", properties: { any: true, no: false } }),
  ).toEqual(["result.any"]);
});

test("a list that says nothing about what is in it", () => {
  const text = { type: "string" };

  expect(listOpenParts({ type: "array" })).toEqual(["result[]"]);
  // ArkType, for a text, any number of rows, and a text.
  expect(
    listOpenParts({ type: "array", prefixItems: [text], minItems: 2 }),
  ).toEqual(["result[]"]);
  expect(
    listOpenParts({ type: "array", prefixItems: [text], maxItems: 1 }),
  ).toEqual([]);
  expect(listOpenParts({ type: "array", items: text })).toEqual([]);
  expect(listOpenParts({ type: "array", maxItems: 0 })).toEqual([]);
  // ArkType, for a text and any number of dates.
  expect(
    listOpenParts({ type: "array", prefixItems: [text], items: {} }),
  ).toEqual(["result[]"]);
  // Whatever else is in this one does not go out.
  expect(listOpenParts({ type: "array", prefixItems: [text] })).toEqual([]);
});

test("whatever comes after named fields is looked at where it is described", () => {
  const list = { type: "array", items: {} };

  expect(
    listOpenParts({ properties: { id: true }, additionalProperties: list }),
  ).toEqual(["result.id", "result.*[]"]);
  // Whatever comes after these does not go out.
  expect(
    listOpenParts({
      type: "object",
      properties: { id: { type: "string" } },
      additionalProperties: {},
    }),
  ).toEqual([]);
  expect(
    listOpenParts({ type: "object", properties: {}, additionalProperties: {} }),
  ).toEqual(["result.*"]);
});

test("an object that names no field at all", () => {
  const open = type({ note: "object" })["~standard"].jsonSchema.output({
    target: "draft-2020-12",
  });

  expect(listOpenParts(open)).toEqual(["result.note"]);
  expect(
    listOpenParts({
      type: "object",
      properties: {},
      additionalProperties: false,
    }),
  ).toEqual([]);
});

test("a text of two patterns is a text, and the sides of a shape speak together", () => {
  const code = z.object({ code: z.string().startsWith("a").endsWith("b") });

  const { jsonSchema } = code["~standard"];

  expect(listOpenParts(jsonSchema.output({ target: "draft-2020-12" }))).toEqual(
    [],
  );

  const id = { type: "object", properties: { id: { type: "string" } } };

  for (const allOf of [[{ minProperties: 1 }], [true], [{}, {}]]) {
    expect(listOpenParts({ ...id, allOf })).toEqual([]);
    expect(listOpenParts({ type: "object", allOf })).toEqual(["result"]);
    expect(listOpenParts({ description: "Any", allOf })).toEqual(["result"]);
    expect(listOpenParts({ allOf: [...allOf, id] })).toEqual([]);
  }

  // What is open further down stays open.
  expect(
    listOpenParts({ ...id, allOf: [{ properties: { meta: {} } }] }),
  ).toEqual(["result.meta"]);
});

test("a result that is a circle is said with what broke", async () => {
  const circle: { [name: string]: unknown } = {};

  circle["self"] = circle;

  const found = await attack(() => ({
    deed: new Deed({
      actions: {
        a: {
          b: action({
            describe: "Reads a circle of things",
            kind: "read",
            output: z.record(z.string(), z.string().or(z.unknown())),
            run: () => circle,
          }),
        },
      },
    }),
    state: () => 0,
  }));

  expect(found.join("\n")).toContain(
    'An agent cannot hear the result of "a.b"',
  );
});

test("words of the app end once", () => {
  expect(["gone", "gone.", "gone!", "gone?"].map(endSentence)).toEqual([
    "gone.",
    "gone.",
    "gone!",
    "gone?",
  ]);
});
