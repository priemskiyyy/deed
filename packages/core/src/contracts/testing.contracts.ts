// Typechecked, never run: what the tools for tests accept.
import { action } from "src/action";
import { Deed } from "src/Deed";
import { attack } from "src/testing/attack";
import { compareOutlines } from "src/testing/compareOutlines";
import { outline } from "src/testing/outline";
import { stress } from "src/testing/stress";
import type { Outline } from "src/types/testing/Outline";
import type { Report } from "src/types/testing/Report";
import { expectTypeOf } from "vitest";
import { z } from "zod";

const createApp = () => {
  const notes = new Map([["1", "bees"]]);

  return {
    notes,
    state: () => notes,
    deed: new Deed({
      actions: {
        notes: {
          remove: action({
            title: () => "Delete",
            input: z.object({ note: z.string() }),
            run: ({ note }) => notes.delete(note),
          }),
          clear: action({ title: () => "Clear", run: () => notes.clear() }),
        },
      },
    }),
  };
};

// ---- What is right.

expectTypeOf(
  await attack(createApp, { inputs: { "notes.remove": { note: "1" } } }),
).toEqualTypeOf<string[]>();

await attack(async () => createApp());

// Both take one, and both take some, so an app says it once.
await attack(createApp, {
  inputs: { "notes.remove": [{ note: "1" }, { note: "2" }] },
});
await stress(createApp, { inputs: { "notes.remove": { note: "1" } } });

expectTypeOf(
  await stress(createApp, {
    inputs: { "notes.remove": [{ note: "1" }, { note: "2" }] },
    moves: {
      "another tab writes": ({ notes }) => {
        expectTypeOf(notes).toEqualTypeOf<Map<string, string>>();
      },
    },
    laws: {
      "there is always one": ({ notes }) => notes.size > 0 || "none is left",
    },
    mayFail: (error) => error instanceof TypeError,
  }),
).toEqualTypeOf<Report>();

const now = outline(createApp().deed);

expectTypeOf(now).toEqualTypeOf<Outline>();
compareOutlines({}, now);

// ---- What is wrong does not compile.

// @ts-expect-error no such action
await attack(createApp, { inputs: { "notes.move": {} } });

// @ts-expect-error a wrong input
await attack(createApp, { inputs: { "notes.remove": { note: 1 } } });

// @ts-expect-error an app without a state cannot be compared
await attack(() => ({ deed: createApp().deed }));

// @ts-expect-error a wrong input among right ones
await stress(createApp, { inputs: { "notes.remove": [{ note: "1" }, {}] } });

// @ts-expect-error a law answers
await stress(createApp, { laws: { nothing: () => {} } });
