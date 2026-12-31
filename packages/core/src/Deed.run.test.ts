import { runInNewContext } from "node:vm";
import { toStandardJsonSchema } from "@valibot/to-json-schema";
import { type } from "arktype";
import { Schema as EffectSchema } from "effect";
import { action } from "src/action";
import { tools } from "src/agents/tools";
import { Deed } from "src/Deed";
import { createNotes, sleep } from "src/Deed.fixture";
import { createDeferred } from "src/internal/createDeferred";
import type { Schema } from "src/types/Schema";
import * as v from "valibot";
import { describe, expect, test, vi } from "vitest";
import { z } from "zod";

// What came from outside, and says that it is a note.
const readNote: (text: string) => { note: string } = JSON.parse;

describe("what it needs", () => {
  test("from code it needs everything, and from a button what is selected fills the rest", async () => {
    const { deed, did } = createNotes();
    const { archive } = deed.do.notes;

    expect(await deed.run("notes.archive", {})).toEqual({
      status: "invalid",
      issues: [expect.stringContaining("note: ")],
    });
    expect(archive.look().state).toBe("incomplete");

    const one = deed.select({ note: "1" });
    const two = deed.select({ note: "2" });

    expect(archive.look().state).toBe("ready");
    expect(await archive.press()).toMatchObject({ status: "done" });
    expect(await deed.run("notes.archive", {})).toMatchObject({
      status: "invalid",
    });
    expect(await deed.do.notes.archive(readNote("{}"))).toMatchObject({
      status: "invalid",
    });

    two();
    await archive.press();
    await archive.press({ note: "3" });
    one();

    expect(did).toEqual(["archive 2 ada", "archive 1 ada", "archive 3 ada"]);
    expect(await archive.press()).toMatchObject({ status: "invalid" });
  });

  test("a button that does not know yet leaves it to what is selected", async () => {
    const { deed, did } = createNotes();

    deed.select({ note: "1" });
    await deed.do.notes.archive.press({ note: undefined });

    expect(did).toEqual(["archive 1 ada"]);
  });

  test("null selects nothing, and the one before it stays", () => {
    const { deed } = createNotes();

    deed.select({ note: "1" });
    deed.select({ note: null });
    deed.select({ note: undefined });

    expect(deed.selected()).toEqual({ note: "1" });
  });

  test("a null that is said on purpose is said", async () => {
    const got: unknown[] = [];

    const deed = new Deed({
      actions: {
        notes: {
          move: action({
            title: () => "Move",
            input: z.object({ folder: z.string().nullable() }),
            run: ({ folder }) => got.push(folder),
          }),
        },
      },
    });

    deed.select({ folder: "work" });
    await deed.do.notes.move.press({ folder: null });
    await deed.do.notes.move.press({});

    expect(got).toEqual([null, "work"]);
  });

  test("a strict input does not suffer from what else is selected", async () => {
    const deed = new Deed({
      actions: {
        notes: {
          archive: action({
            title: () => "Archive",
            input: z.strictObject({ note: z.string() }),
            run: () => {},
          }),
          tag: action({
            title: () => "Tag",
            input: z.object({ tag: z.string() }),
            run: () => {},
          }),
        },
      },
    });

    deed.select({ note: "1", tag: "2" });

    expect(deed.do.notes.archive.look().state).toBe("ready");
    expect(await deed.do.notes.archive.press()).toMatchObject({
      status: "done",
    });
  });

  test("a schema that cannot name its fields still gets what is selected", () => {
    const only: Schema<{ note: string }, { note: string }> = {
      "~standard": {
        ...z.object({ note: z.string() })["~standard"],
        jsonSchema: {
          input: () => {
            throw new Error("no words");
          },
          output: () => ({}),
        },
      },
    };

    const deed = new Deed({
      actions: {
        notes: {
          archive: action({
            title: () => "Archive",
            input: only,
            run: () => {},
          }),
        },
      },
    });

    deed.select({ note: "1" });

    expect(deed.do.notes.archive.look().state).toBe("ready");
  });
});

describe("pressed twice", () => {
  test("it happens once, and another one is another one", async () => {
    const { deed, did, now } = createNotes();
    const { archive } = deed.do.notes;

    now.slow = 5;

    const all = [
      archive({ note: "1" }),
      archive.press({ note: "1" }),
      deed.run("notes.archive", { note: "1" }),
      archive({ note: "2" }),
    ];

    expect(archive.look({ note: "1" }).isRunning).toBe(true);
    expect(archive.look({ note: "3" }).isRunning).toBe(false);

    await Promise.all(all);

    expect(did).toEqual(["archive 1 ada", "archive 2 ada"]);
    expect(archive.look({ note: "1" }).isRunning).toBe(false);
  });

  const countRuns = async (input: Schema<object, unknown>, all: unknown[]) => {
    let count = 0;

    const deed = new Deed({
      actions: {
        a: {
          b: action({
            title: () => "x",
            input,
            run: async () => {
              count += 1;
              await sleep(1);
            },
          }),
        },
      },
    });

    await Promise.all(all.map((one) => deed.run("a.b", one)));

    return count;
  };

  test("the same thing in another order is the same thing", async () => {
    expect(
      await countRuns(z.record(z.string(), z.unknown()), [
        { x: 1, y: { p: 1, q: [2, 3] } },
        { y: { q: [2, 3], p: 1 }, x: 1 },
        { x: 1, y: { p: 1, q: [3, 2] } },
      ]),
    ).toBe(2);
  });

  test("the same thing out of another realm is the same thing", async () => {
    const read = (source: string): unknown => runInNewContext(`(${source})`);
    const any = z.object({ thing: z.any() });

    for (const source of [
      "{ x: 1 }",
      "new Date(1)",
      "new Map([[1, 2]])",
      "new Set([1])",
    ]) {
      const [one, other] = [{ thing: read(source) }, { thing: read(source) }];

      expect(await countRuns(any, [one, other]), source).toBe(1);
    }
  });

  test("a default that is written out is the same as one that is left out", async () => {
    expect(
      await countRuns(z.object({ at: z.number().default(3) }), [
        {},
        { at: 3 },
        { at: 4 },
      ]),
    ).toBe(2);
  });

  test("a schema that makes something new each time does not make it twice", async () => {
    let count = 0;

    const stamped = z.object({ note: z.string() }).transform((value) => {
      count += 1;

      return { ...value, count };
    });

    expect(await countRuns(stamped, [{ note: "1" }, { note: "1" }])).toBe(1);
  });

  test("two that go down too deep are two things", async () => {
    const deep: unknown = JSON.parse(`${"[".repeat(9000)}${"]".repeat(9000)}`);

    expect(
      await countRuns(z.object({ note: z.string(), deep: z.any() }), [
        { note: "1", deep },
        { note: "2", deep },
      ]),
    ).toBe(2);
  });

  test("two files are two things, and so are a number and its text", async () => {
    const any = z.object({ thing: z.any() });
    const file = new File(["1"], "one");

    expect(
      await countRuns(any, [
        { thing: file },
        { thing: file },
        { thing: new File(["1"], "one") },
      ]),
    ).toBe(2);
    expect(
      await countRuns(any, [
        { thing: 5n },
        { thing: "5n" },
        { thing: Number.NaN },
        { thing: null },
      ]),
    ).toBe(4);
  });

  test("it knows that it runs from the first moment on", async () => {
    const seen: boolean[] = [];

    const deed = new Deed({
      actions: {
        a: {
          b: action({
            title: () => "x",
            run: () => {
              seen.push(deed.lookAs("a.b").isRunning);
            },
          }),
        },
      },
    });

    await deed.do.a.b();

    expect(seen).toEqual([true]);
  });
});

describe("why not", () => {
  test("not this person, not this thing, and in words", async () => {
    const { deed, did, now } = createNotes({
      user: { id: "bob", isOwner: false },
    });

    const { archive, merge } = deed.do.notes;

    expect(await archive({ note: "1" })).toEqual({
      status: "denied",
      why: "Only the owner",
    });
    expect(await merge({ note: "1" })).toEqual({
      status: "unfit",
      why: "It is no double",
    });

    now.user = { id: "ada", isOwner: true };
    await archive({ note: "1" });

    expect(archive.look({ note: "1" })).toMatchObject({
      state: "unfit",
      why: "It is archived",
    });
    expect(did).toEqual(["archive 1 ada"]);
  });

  test("what a component does, while it is there. The last one wins", async () => {
    const { deed } = createNotes();
    const { find } = deed.do.notes;
    const said: string[] = [];

    expect(find.look().state).toBe("absent");
    expect(await find()).toEqual({ status: "absent" });

    const one = find.on({ run: () => said.push("one") });
    const two = find.on({ run: () => said.push("two") });

    await find();
    two();
    await find();
    one();
    one();

    expect(said).toEqual(["two", "one"]);
    expect(find.look().state).toBe("absent");
  });

  test("by its name, for a link or for Siri", async () => {
    const { deed, events } = createNotes();

    expect(
      await deed.run("notes.archive", { note: "1" }, { from: "siri" }),
    ).toMatchObject({ status: "done" });
    expect(await deed.run("notes.nothing", {})).toEqual({ status: "unknown" });
    expect(await deed.run("notes.archive", "nonsense")).toMatchObject({
      status: "invalid",
    });
    expect(events[0]).toBe("notes.archive siri done");
    expect(deed.lookAs("notes.nothing").state).toBe("absent");
  });
});

describe("what breaks", () => {
  const boom = (): never => {
    throw new Error("boom");
  };

  test("what fails is an answer", async () => {
    const { deed, now, errors, events } = createNotes();

    now.isDown = true;

    expect(await deed.do.notes.archive({ note: "1" })).toMatchObject({
      status: "failed",
    });
    expect(errors).toEqual(["Error: offline"]);
    expect(events).toEqual(["notes.archive code failed"]);
    expect(deed.last()).toBe(null);
  });

  test("an app that listens badly goes on", async () => {
    const deed = new Deed({
      actions: {
        a: {
          b: action({ title: boom, can: boom, run: () => {} }),
          c: action({ title: () => "c", run: () => 5 }),
          d: action({
            title: () => "d",
            keywords: boom,
            choices: boom,
            run: () => {},
          }),
        },
      },
      onEvent: boom,
      onError: boom,
    });

    let isLoud = false;

    deed.subscribe(() => {
      if (isLoud) {
        boom();
      }
    });
    isLoud = true;

    expect(await deed.do.a.b()).toEqual({
      status: "denied",
      why: "Something went wrong",
    });
    expect(await deed.do.a.c()).toMatchObject({ status: "done", result: 5 });
    expect(deed.offers()).toMatchObject([
      { title: "a.b", state: "denied" },
      { title: "c", state: "ready" },
    ]);
  });

  test("a title, a rule, a list and a listener that break are told to the app", () => {
    const errors: string[] = [];

    const deed = new Deed({
      onError: (error) => errors.push(String(error)),
      actions: {
        a: {
          b: action({ title: boom, run: () => {} }),
          c: action({ title: () => "c", choices: boom, run: () => {} }),
          d: action({ title: () => "d", can: boom, run: () => {} }),
        },
      },
    });

    expect(deed.do.a.b.look().title).toBe("a.b");
    expect(errors.length).toBe(1);
    expect(deed.do.a.d.look().state).toBe("denied");
    expect(errors.length).toBe(2);
    expect(deed.offers().length).toBe(2);
    expect(errors.length).toBe(5);

    deed.subscribe(boom);
    deed.refresh();
    expect(errors).toEqual(errors.map(() => "Error: boom"));
    expect(errors.length).toBe(6);
  });

  test("nobody knows who is here, so nobody may", async () => {
    const errors: unknown[] = [];

    const deed = new Deed({
      who: boom,
      onError: (error) => errors.push(error),
      actions: { a: { b: action({ title: () => "x", run: () => 5 }) } },
    });

    expect(await deed.do.a.b()).toEqual({
      status: "denied",
      why: "Something went wrong",
    });
    expect(errors).not.toEqual([]);
  });

  test("a schema that breaks is an answer, and the menu stays", async () => {
    const input = z.object({
      word: z.string().transform((word) => {
        if (word === "x") {
          return boom();
        }

        return word;
      }),
    });

    const deed = new Deed({
      actions: {
        a: { b: action({ title: () => "b", input, run: () => 5 }) },
      },
    });

    expect(deed.offers()).toMatchObject([{ state: "incomplete" }]);

    deed.select({ word: "x" });

    expect(deed.offers()).toMatchObject([
      { state: "unfit", why: "Something went wrong" },
    ]);
    expect(await deed.do.a.b({ word: "x" })).toEqual({
      status: "unfit",
      why: "Something went wrong",
    });
    expect(await deed.do.a.b({ word: "y" })).toMatchObject({ status: "done" });
  });

  test("a schema that waits is refused in words", async () => {
    const input = z.object({ note: z.string().refine(async () => true) });
    const errors: string[] = [];

    const deed = new Deed({
      onError: (error) => {
        errors.push(String(error));
      },
      actions: {
        a: { b: action({ title: () => "x", input, run: () => {} }) },
      },
    });

    expect(await deed.do.a.b({ note: "1" })).toMatchObject({
      status: "failed",
      error: { code: "SCHEMA_WAITS" },
    });

    deed.select({ note: "1" });

    expect(deed.offers()).toMatchObject([
      { state: "unfit", why: "Something went wrong" },
    ]);
    expect(errors.at(-1)).toContain("a schema that waits");
  });

  test("a check that breaks at first sight costs neither the menu nor the tools", async () => {
    const notes = new Map([["1", { isOpen: true }]]);

    const readNote = (id: string) => {
      const note = notes.get(id);

      if (note === undefined) {
        throw new Error("gone");
      }

      return note;
    };

    const input = z
      .object({ note: z.string().optional() })
      .refine(({ note = "" }) => readNote(note).isOpen);

    const deed = new Deed({
      actions: {
        a: {
          list: action({
            title: () => "List",
            describe: "Lists all of them",
            kind: "read",
            run: () => {},
          }),
          close: action({
            title: () => "Close",
            describe: "Closes one of them",
            kind: "change",
            input,
            run: () => {},
          }),
        },
      },
    });

    expect(deed.offers().map(({ title, state }) => [title, state])).toEqual([
      ["List", "ready"],
      ["Close", "unfit"],
    ]);
    expect(tools(deed).map(({ name }) => name)).toEqual(["a_list", "a_close"]);
    expect(await deed.do.a.close({ note: "1" })).toMatchObject({
      status: "done",
    });
  });

  test("what goes down too deep is an answer too", async () => {
    const { deed, did } = createNotes();
    const deep: unknown = JSON.parse(`${"[".repeat(9000)}${"]".repeat(9000)}`);

    expect(await deed.run("notes.archive", { note: "1", deep })).toMatchObject({
      status: "done",
    });
    expect(did).toEqual(["archive 1 ada"]);
  });

  test("an input that breaks when it is read", async () => {
    const { deed, errors } = createNotes();

    const broken = {
      get note(): string {
        throw new Error("boom");
      },
    };

    // Zod answers with a promise where something throws, and the first time that says that it waits.
    expect(await deed.run("notes.archive", broken)).toMatchObject({
      status: "failed",
      error: { code: "SCHEMA_WAITS" },
    });
    await deed.run("notes.archive", { note: "1" });
    expect(await deed.run("notes.archive", broken)).toEqual({
      status: "unfit",
      why: "Something went wrong",
    });
    expect(errors.length).toBe(2);
  });

  test("what a library caught is not said to whoever asked", async () => {
    const boom = (): never => {
      throw new Error("postgres://ada:secret@db");
    };

    const note = EffectSchema.String.check(EffectSchema.makeFilter(boom));

    const effect = EffectSchema.toStandardSchemaV1(
      EffectSchema.toStandardJSONSchemaV1(EffectSchema.Struct({ note })),
    );

    const arktype = type({ note: type("string").pipe.try(boom) });

    const json = type({
      note: type("string.json.parse").configure({ message: "Send JSON" }),
      word: type("string").pipe.try(boom),
    });

    const odd = {
      toString: () => {
        throw new Error("no words");
      },
    };

    const quiet = new Error("ada:secret");

    quiet.toString = () => "quiet";

    const words: Schema<object> = {
      "~standard": {
        ...z.object({})["~standard"],
        validate: () => ({
          issues: [
            { message: "No, (ada:secret)", cause: "ada:secret" },
            { message: "No, because of something", cause: odd },
            { message: "Not today", cause: new Error("ada:secret") },
            { message: "No, ada:secret", cause: quiet },
            { message: "It is undefined" },
          ],
        }),
      },
    };

    const errors: string[] = [];

    const deed = new Deed({
      onError: (error) => {
        errors.push(String(error));
      },
      actions: {
        a: {
          effect: action({ title: () => "x", input: effect, run: () => {} }),
          arktype: action({ title: () => "x", input: arktype, run: () => {} }),
          json: action({ title: () => "x", input: json, run: () => {} }),
          words: action({ title: () => "x", input: words, run: () => {} }),
        },
      },
    });

    expect(await deed.run("a.effect", { note: "1" })).toEqual({
      status: "unfit",
      why: "Something went wrong",
    });
    expect(errors).toEqual([expect.stringContaining("secret@db")]);
    expect(await deed.run("a.arktype", { note: "1" })).toEqual({
      status: "invalid",
      issues: ["note: It does not fit"],
    });
    expect(await deed.run("a.json", { note: "{ada", word: "x" })).toEqual({
      status: "invalid",
      issues: ["note: Send JSON", "word: It does not fit"],
    });
    expect(await deed.run("a.words")).toEqual({
      status: "invalid",
      issues: [
        "It does not fit",
        "It does not fit",
        "Not today",
        "It does not fit",
        "It is undefined",
      ],
    });
    expect(await deed.run("a.effect", {})).toEqual({
      status: "invalid",
      issues: ["note: Missing key"],
    });
  });
});

describe("giving up", () => {
  const createSlow = () => {
    const { promise, resolve } = createDeferred<string>();
    const aborted: string[] = [];

    const deed = new Deed({
      actions: {
        a: {
          b: action({
            title: () => "x",
            run: (_, { signal, from }) => {
              signal.addEventListener("abort", () => {
                aborted.push(from);
              });

              return promise;
            },
          }),
        },
      },
    });

    return { deed, resolve, aborted };
  };

  test("an agent that gives up does not end what a person began", async () => {
    const { deed, resolve, aborted } = createSlow();
    const ending = new AbortController();

    const theirs = deed.run(
      "a.b",
      {},
      { from: "agent", signal: ending.signal },
    );

    const mine = deed.do.a.b();

    ending.abort();
    resolve("done");

    expect(await mine).toMatchObject({ status: "done", result: "done" });
    expect(await theirs).toMatchObject({ status: "done" });
    expect(aborted).toEqual([]);
  });

  test("whoever looks sees at once that nobody waits for it any more", async () => {
    const { deed, resolve } = createSlow();
    const ending = new AbortController();
    const seen: boolean[] = [];

    const running = deed.run(
      "a.b",
      {},
      { from: "agent", signal: ending.signal },
    );

    deed.subscribe(() => {
      seen.push(deed.do.a.b.look().isRunning);
    });
    ending.abort();

    expect(seen).toEqual([false]);

    resolve("late");
    await running;
  });

  test("once everybody gave up it is aborted, and whoever comes then begins again", async () => {
    const { deed, resolve, aborted } = createSlow();
    const [one, two] = [new AbortController(), new AbortController()];

    const all = [one, two].map(({ signal }, index) =>
      deed.run("a.b", {}, { from: `agent ${index}`, signal }),
    );

    one.abort();

    expect(aborted).toEqual([]);

    two.abort();

    expect(aborted).toEqual(["agent 0"]);
    expect(deed.do.a.b.look().isRunning).toBe(false);

    const mine = deed.do.a.b();

    expect(deed.do.a.b.look().isRunning).toBe(true);

    resolve("late");
    await Promise.all(all);

    expect(await mine).toMatchObject({ result: "late" });
    expect(aborted).toEqual(["agent 0"]);
  });

  test("what was given up ends later, and does not end the one that began since", async () => {
    const ends: (() => void)[] = [];
    const ending = new AbortController();

    const deed = new Deed({
      actions: {
        a: {
          b: action({
            title: () => "x",
            run: () =>
              new Promise<void>((resolve) => {
                ends.push(resolve);
              }),
          }),
        },
      },
    });

    const first = deed.run("a.b", {}, { from: "x", signal: ending.signal });

    ending.abort();

    const second = deed.do.a.b();

    ends[0]?.();
    await first;

    expect(deed.do.a.b.look().isRunning).toBe(true);

    const third = deed.do.a.b();

    ends[1]?.();

    expect(await third).toBe(await second);
    expect(ends).toHaveLength(2);
  });

  test("whoever gave up before runs nothing", async () => {
    const { deed } = createSlow();
    const ending = new AbortController();

    ending.abort();

    expect(
      await deed.run("a.b", {}, { from: "agent", signal: ending.signal }),
    ).toEqual({ status: "refused" });
    expect(deed.do.a.b.look().isRunning).toBe(false);
  });

  test("whoever gives up when it is over gives up nothing", async () => {
    const { deed, resolve, aborted } = createSlow();
    const ending = new AbortController();

    const running = deed.run(
      "a.b",
      {},
      { from: "agent", signal: ending.signal },
    );

    resolve("done");
    await running;
    ending.abort();

    expect(aborted).toEqual([]);
  });
});

test("a schema that cannot be written is asked for its fields once", () => {
  const write = vi.fn((): never => {
    throw new Error("It cannot be written");
  });

  const input: Schema<{ note: string }> = {
    "~standard": {
      ...z.object({ note: z.string() })["~standard"],
      jsonSchema: { input: write, output: write },
    },
  };

  const deed = new Deed({
    actions: { a: { b: action({ title: () => "b", input, run: () => {} }) } },
  });

  deed.select({ note: "1" });

  for (const { b } of [deed.do.a, deed.do.a]) {
    expect(b.look().state).toBe("ready");
  }

  expect(write).toHaveBeenCalledTimes(1);
});

test("a choice of several shapes gets what is selected, whichever of them names it", async () => {
  const seen: unknown[] = [];

  const deed = new Deed({
    actions: {
      a: {
        move: action({
          title: () => "Move",
          input: z.discriminatedUnion("to", [
            z.strictObject({ to: z.literal("folder"), folder: z.string() }),
            z.strictObject({ to: z.literal("top"), note: z.string() }),
          ]),
          run: (input) => {
            seen.push(input);
          },
        }),
      },
    },
  });

  deed.select({ folder: "f" });
  await deed.do.a.move.press({ to: "folder" });

  expect(seen).toEqual([{ to: "folder", folder: "f" }]);
});

test("what several schemas want together is selected, and of one that means itself too", async () => {
  const seen: unknown[] = [];

  const itself: z.ZodType<{ note: string }, { note: string }> = z.lazy(() =>
    z.union([z.strictObject({ note: z.string() }), itself]),
  );

  const deed = new Deed({
    actions: {
      a: {
        both: action({
          title: () => "Both",
          input: toStandardJsonSchema(
            v.intersect([
              v.object({ note: v.string() }),
              v.object({ folder: v.string() }),
            ]),
          ),
          run: (input) => {
            seen.push(input);
          },
        }),
        itself: action({
          title: () => "Itself",
          input: itself,
          run: (input) => {
            seen.push(input);
          },
        }),
      },
    },
  });

  deed.select({ note: "1", folder: "f" });
  await deed.do.a.both.press();
  await deed.do.a.itself.press();

  expect(seen).toEqual([{ note: "1", folder: "f" }, { note: "1" }]);
});

test("what is wrong is said with the way to it, whoever wrote the schema", async () => {
  const deed = new Deed({
    actions: {
      a: {
        b: action({
          title: () => "b",
          input: toStandardJsonSchema(
            v.object({ note: v.object({ id: v.string("No id") }) }),
          ),
          run: () => {},
        }),
      },
    },
  });

  expect(await deed.run("a.b", { note: { id: 1 } })).toEqual({
    status: "invalid",
    issues: ["note.id: No id"],
  });
});
