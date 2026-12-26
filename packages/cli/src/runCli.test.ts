import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport } from "@modelcontextprotocol/server";
import { action, Deed } from "@priemskiyyy/deed";
import { config } from "src/config";
import { createApp, openNotes } from "src/openNotes.fixture";
import { describe, expect, test, vi } from "vitest";

const read: (text: string) => unknown = JSON.parse;

describe("what somebody types", () => {
  test.each(["", "--help", "lock --help"])(
    "says what there is for `deed %s`",
    async (line) => {
      const [said, end] = await openNotes().type(line);

      expect(said).toContain("deed lock [--check]");
      expect(said).toContain("create: createApp");
      expect(end).toBe("ends with 0");
    },
  );

  test.each([
    [
      "lsit",
      'there is no command "lsit". There is list, lock, attack, stress, mcp.',
    ],
    ["list notes", "write it like this: deed list"],
    ["list --check", "write it like this: deed list"],
    ["attack --lives 5", "write it like this: deed attack"],
    ["stress --lives 1e3", '"1e3" is no whole number from 1 on.'],
    ["stress --steps 0", '"0" is no whole number from 1 on.'],
    ["stress --seed 1.5", '"1.5" is no whole number from 1 on.'],
    ["mcp --trust all", 'there is no trust "all". There is read, ask, free.'],
    [
      "lock --check",
      "there is no deed.lock.json. Run `deed lock`, read it, and commit it.",
    ],
  ])("refuses `deed %s`", async (line, message) => {
    expect(await openNotes().type(line)).toEqual([
      `deed: ${message}`,
      "ends with 2",
    ]);
  });

  test("refuses a flag that nobody knows", async () => {
    const [said, end] = await openNotes().type("list --jsn");

    expect(said).toContain("'--jsn'");
    expect(end).toBe("ends with 2");
  });

  test("takes no orders for the terminal from an app that breaks either", async () => {
    const broken = config({
      create: () => {
        throw new Error("\u001B[2Jone\ntwo\u009B");
      },
    });

    expect(await openNotes().typeWith(broken, "list")).toEqual([
      "deed:  [2Jone\ntwo ",
      "ends with 2",
    ]);
  });

  test("gives a program every character back, and a terminal no order", async () => {
    const title = "A\u001B[2J\u009B\u007Fb";

    const strange = config({
      create: () => ({
        deed: new Deed({
          actions: { a: { b: action({ title: () => title, run: () => {} }) } },
        }),
        state: () => 0,
      }),
    });

    const [json = "", ending] = await openNotes().typeWith(
      strange,
      "list --json",
    );

    expect(ending).toBe("ends with 0");
    expect(json).not.toMatch(/[^\P{Cc}\n]/u);
    expect(JSON.parse(json)).toMatchObject({ "a.b": { title } });
  });

  test.each([undefined, null, 1, {}, { create: createApp() }])(
    "says what is missing when the config exports %j",
    async (exported) => {
      expect(await openNotes().typeWith(exported, "list")).toEqual([
        "deed: the config exports no app. Write: export default config({ create: createApp });",
        "ends with 2",
      ]);
    },
  );

  test.each([
    [new Error("no app"), "no app"],
    [
      new Error("fetch failed", { cause: new Error("nobody is there") }),
      "fetch failed: nobody is there",
    ],
    [new Error("no app", { cause: 5 }), "no app"],
    ["only a word", "only a word"],
  ])("says what broke in the app: %s", async (error, message) => {
    const broken = config({
      create: vi
        .fn<() => Promise<ReturnType<typeof createApp>>>()
        .mockRejectedValue(error),
    });

    expect(await openNotes().typeWith(broken, "list")).toEqual([
      `deed: ${message}`,
      "ends with 2",
    ]);
  });
});

describe("deed list", () => {
  test("says everything, and takes no orders for the terminal from a title", async () => {
    expect(await openNotes().type("list")).toEqual([
      "action         kind    keys  title        what agents read",
      "notes.archive  change  E     Archive [2J  Archives one note",
      "notes.remove   final   -     -            Deletes one note for good",
      "notes.find     change  -     Find         -",
      "ends with 0",
    ]);
  });

  test("says it to a program", async () => {
    const [said = ""] = await openNotes().type("list --json");

    expect(read(said)).toMatchObject({
      "notes.archive": { kind: "change", agents: { isUntrusted: false } },
      "notes.find": { title: "Find" },
    });
  });
});

describe("deed lock", () => {
  test("writes it down, and is quiet until something changes", async () => {
    const { lock, type, typeWith } = openNotes();

    expect(await type("lock")).toEqual([
      '! "notes.archive" is new, agents see it, and it is "change".',
      '! "notes.remove" is new, agents see it, and it is "final".',
      '  "notes.find" is new.',
      "Written to deed.lock.json. Commit it.",
      "ends with 0",
    ]);
    expect(await type("lock --check")).toEqual([
      "Nothing changed.",
      "ends with 0",
    ]);

    // Prettier writes it in its own way, and that is no change.
    lock.text = JSON.stringify(read(lock.text ?? ""));

    const written = lock.text;

    expect(await type("lock")).toEqual(["Nothing changed.", "ends with 0"]);
    expect(lock.text).toBe(written);

    const loose = config({ create: () => createApp({ isLoose: true }) });

    expect(await typeWith(loose, "lock --check")).toEqual([
      '! "notes.remove" was "final", and is "change".',
      "Read it, run `deed lock`, and commit deed.lock.json.",
      "ends with 1",
    ]);
    expect(lock.text).toBe(written);

    const [json = "", end] = await typeWith(loose, "lock --check --json");

    expect(read(json)).toEqual([
      { weight: "more", what: '"notes.remove" was "final", and is "change".' },
    ]);
    expect(end).toBe("ends with 1");
  });

  test.each(["1", "null", '{"a.b":1}', '{"a.b":{"kind":"all"}}'])(
    "a lock that says %s is no lock",
    async (text) => {
      expect(await openNotes(text).type("lock --check")).toEqual([
        "deed: deed.lock.json is not what `deed lock` writes. Delete it, and run `deed lock`.",
        "ends with 2",
      ]);
    },
  );

  test("neither is one with agents that are none, or half of a file", async () => {
    const [said] = await openNotes(
      '{"a.b":{"kind":"read","canUndo":false,"agents":1}}',
    ).type("lock");

    expect(said).toContain("is not what `deed lock` writes");

    const [half, end] = await openNotes("{").type("lock");

    expect(half).toContain("deed: deed.lock.json is no JSON: ");
    expect(end).toBe("ends with 2");
  });
});

describe("deed attack", () => {
  test("with your inputs", async () => {
    expect(await openNotes().type("attack")).toEqual([
      "Every action is what it says it is.",
      "ends with 0",
    ]);
  });

  test("ends with 1 when there is something to look at", async () => {
    expect(
      await openNotes().typeWith(config({ create: createApp }), "attack"),
    ).toEqual([
      '"notes.archive" was not tried. Give inputs["notes.archive"].',
      '"notes.remove" was not tried. Give inputs["notes.remove"].',
      "ends with 1",
    ]);
  });
});

describe("deed stress", () => {
  test("says how many lives there were, and what was never done", async () => {
    const lines = await openNotes().type("stress --lives 3 --steps 2");

    expect(lines).toEqual([
      "3 lives, and nothing went wrong.",
      expect.stringMatching(/^What happened: \d+ \w/u),
      expect.stringMatching(/^Never done: .*notes\.find.*\. Give better/u),
      "ends with 0",
    ]);
  });

  test("tells the story, and how to see it once more", async () => {
    const { typeWith } = openNotes();

    const broken = config({
      create: createApp,
      inputs: { "notes.remove": { note: "1" } },
      laws: { "nobody deletes a note": ({ notes }) => notes.has("1") },
      seed: 5,
    });

    const lines = await typeWith(broken, "stress --lives 200");
    const again = lines.find((line) => line.startsWith("Once more: ")) ?? "";

    expect(lines[0]).toMatch(/^Broken in life \d+: .*nobody deletes a note/u);
    expect(lines.join()).toContain("notes.remove");
    expect(lines.at(-1)).toBe("ends with 1");

    const [first] = await typeWith(
      broken,
      again.replace("Once more: deed ", ""),
    );

    expect(first).toMatch(/^Broken in life 1: .*nobody deletes a note/u);
  });

  test("everything was done", async () => {
    const everything = config({
      create: () => {
        const app = createApp();

        app.deed.do.notes.find.on({ run: () => {} });

        return app;
      },
      inputs: {
        "notes.archive": { note: "1" },
        "notes.remove": { note: "2" },
      },
    });

    const lines = await openNotes().typeWith(everything, "stress --json");

    expect(read(lines[0] ?? "")).toMatchObject({ lives: 50, untouched: [] });
    expect(await openNotes().typeWith(everything, "stress")).toHaveLength(3);
  });
});

test("deed mcp says nothing itself, and logs what an agent does", async () => {
  const { type, servers, logged } = openNotes();

  expect(await type("mcp --trust free")).toEqual(["ends with 0"]);
  expect(await type("mcp --json")).toEqual(["ends with 0"]);

  const [free] = servers.map((create) => create());
  const client = new Client({ name: "agent", version: "1.0.0" });
  const [near, far] = InMemoryTransport.createLinkedPair();

  await free?.connect(far);
  await client.connect(near);
  await client.callTool({ name: "notes_archive", arguments: { note: "1" } });
  await client.callTool({ name: "\u001B[2Ja\nnotes_remove: done" });

  expect(logged).toEqual([
    "notes_archive: done",
    " [2Ja notes_remove: done: unknown",
  ]);
  // One for each of the two that asked for it.
  expect(servers.length).toBe(2);
});
