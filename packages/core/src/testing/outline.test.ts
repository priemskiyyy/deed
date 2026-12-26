import { action } from "src/action";
import { Deed } from "src/Deed";
import { createNotes } from "src/Deed.fixture";
import { compareOutlines } from "src/testing/compareOutlines";
import { outline } from "src/testing/outline";
import type { Actions } from "src/types/Actions";
import { expect, test } from "vitest";
import { z } from "zod";

const write = (b: Actions[string][string]) =>
  outline(new Deed({ actions: { a: { b } } }));

const list = action({
  describe: "Lists all notes",
  kind: "read",
  isUntrusted: true,
  output: z.object({ notes: z.array(z.object({ id: z.string() })) }),
  run: () => ({ notes: [] }),
});

test("everything that an app can do, and what agents see of it", () => {
  const { "notes.archive": archive, "notes.find": find } = outline(
    createNotes().deed,
  );

  expect(archive).toEqual({
    title: "Archive",
    keys: "E",
    kind: "change",
    canUndo: true,
    agents: {
      describe: "Archives one note",
      isUntrusted: false,
      input: {
        type: "object",
        properties: {
          note: { type: "string", description: "The id of a note" },
        },
        required: ["note"],
      },
    },
  });
  expect(find).toEqual({
    title: "Find",
    keys: "/",
    kind: "change",
    canUndo: false,
  });
});

test("it can be written down, and is still the same", () => {
  const before = outline(createNotes().deed);

  const read: (text: string) => typeof before = JSON.parse;

  expect(compareOutlines(read(JSON.stringify(before)), before)).toEqual([]);
});

test("a schema without words is worth a line", () => {
  expect(
    write(
      action({
        describe: "Moves it there",
        kind: "change",
        input: z.object({ at: z.date() }),
        run: () => {},
      }),
    )["a.b"]?.agents?.input,
  ).toEqual({ $comment: "It cannot be written as JSON Schema." });
});

test("an agent hears more", () => {
  const more = z.object({
    notes: z.array(z.object({ id: z.string(), owner: z.string() })),
    count: z.number(),
  });

  expect(
    compareOutlines(write(list), write({ ...list, output: more })),
  ).toEqual([
    {
      weight: "more",
      what: 'Agents hear more of "a.b": notes[].owner, count.',
    },
  ]);

  const loose = z.object({
    notes: z.array(z.object({ id: z.unknown() })),
  });

  expect(
    compareOutlines(write(list), write({ ...list, output: loose })),
  ).toEqual([{ weight: "more", what: 'Agents hear something else of "a.b".' }]);
});

test("an agent sees more, or may do more", () => {
  const trusted = action({
    describe: "Lists all notes",
    kind: "read",
    output: z.object({ notes: z.array(z.object({ id: z.string() })) }),
    run: () => ({ notes: [] }),
  });

  const plain = action({ title: () => "x", kind: "final", run: () => {} });

  const seen = action({
    title: () => "x",
    describe: "Does it for good",
    kind: "final",
    run: () => {},
  });

  expect(compareOutlines(write(plain), write(seen))).toEqual([
    { weight: "more", what: 'Agents see "a.b", and it is "final".' },
  ]);
  expect(
    compareOutlines(write(seen), write({ ...seen, kind: "read" })),
  ).toEqual([{ weight: "more", what: '"a.b" was "final", and is "read".' }]);
  expect(compareOutlines({}, write(seen))).toEqual([
    {
      weight: "more",
      what: '"a.b" is new, agents see it, and it is "final".',
    },
  ]);
  expect(compareOutlines(write(list), write(trusted))).toEqual([
    {
      weight: "more",
      what: 'Agents trust the words of others that come out of "a.b".',
    },
  ]);
});

test("whatever else is not as it was", () => {
  const before = write(
    action({
      title: () => "Archive",
      keys: "E",
      describe: "Archives one note",
      kind: "change",
      input: z.object({ note: z.string() }),
      output: z.object({ count: z.number() }),
      run: () => ({ count: 1 }),
      undo: () => {},
    }),
  );

  const after = write(
    action({
      title: () => "Put away",
      keys: "A",
      describe: "Puts one note away",
      kind: "final",
      input: z.object({ note: z.number() }),
      run: () => {},
    }),
  );

  expect(compareOutlines(before, after)).toEqual(
    [
      'Agents hear nothing of "a.b" any more.',
      'Agents send something else to "a.b".',
      '"a.b" is described in other words.',
      '"a.b" was "change", and is "final".',
      '"a.b" has the title "Put away", and had "Archive".',
      '"a.b" has the keys "A", and had "E".',
      '"a.b" cannot be taken back any more.',
    ].map((what) => ({ weight: "other", what })),
  );
  expect(compareOutlines(before, {})).toEqual([
    { weight: "other", what: '"a.b" is gone.' },
  ]);

  const hidden = write(action({ title: () => "Archive", keys: "E" }));

  expect(compareOutlines({}, hidden)).toEqual([
    { weight: "other", what: '"a.b" is new.' },
  ]);
  expect(compareOutlines(write(list), hidden)[0]).toEqual({
    weight: "other",
    what: 'Agents do not see "a.b" any more.',
  });
});

test("an agent hears something for the first time", () => {
  const create = (more: object) =>
    outline(
      new Deed({
        actions: {
          a: {
            b: { describe: "Reads one thing there", kind: "read", ...more },
          },
        },
      }),
    );

  expect(
    compareOutlines(
      create({}),
      create({ output: z.object({ id: z.string() }) }),
    ),
  ).toEqual([{ weight: "more", what: 'Agents hear more of "a.b": id.' }]);
});

test("whatever comes or goes", () => {
  const bare = action({
    describe: "Does one thing",
    kind: "change",
    run: () => {},
  });

  const full = action({
    title: () => "One thing",
    keys: "O",
    describe: "Does one thing",
    kind: "change",
    isUntrusted: true,
    run: () => {},
    undo: () => {},
  });

  const compare = (before: Actions[string][string], after: typeof before) =>
    compareOutlines(write(before), write(after)).map(({ what }) => what);

  expect(compare(bare, full)).toEqual([
    'Agents are told that "a.b" answers with words of others.',
    '"a.b" has the title "One thing" now.',
    '"a.b" has the keys "O" now.',
    '"a.b" can be taken back now.',
  ]);
  expect(compare(full, bare)).toEqual([
    'Agents trust the words of others that come out of "a.b".',
    '"a.b" has no title any more. It had "One thing".',
    '"a.b" has no keys any more. It had "O".',
    '"a.b" cannot be taken back any more.',
  ]);
});
