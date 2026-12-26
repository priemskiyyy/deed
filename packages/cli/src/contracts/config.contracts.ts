import { action, Deed } from "@priemskiyyy/deed";
import { config } from "src/config";
import type { Config } from "src/types/Config";
import { expectTypeOf } from "vitest";
import { z } from "zod";

const createApp = () => {
  const notes = new Set(["1"]);

  const deed = new Deed({
    actions: {
      notes: {
        archive: action({
          title: () => "Archive",
          input: z.object({ note: z.string() }),
          run: ({ note }) => {
            notes.delete(note);
          },
        }),
      },
    },
  });

  return { deed, notes, state: () => notes };
};

config({ create: createApp }) satisfies Config;
config({ create: () => Promise.resolve(createApp()) }) satisfies Config;

config({
  create: createApp,
  inputs: { "notes.archive": [{ note: "1" }, { note: "2" }] },
  moves: {
    "somebody else": ({ notes }) => {
      expectTypeOf(notes).toEqualTypeOf<Set<string>>();
    },
  },
  laws: { "no note is lost": ({ notes }) => notes.size === 1 },
  lives: 200,
}) satisfies Config;

// ---- What is wrong does not compile.

// @ts-expect-error There is no app.
config({ inputs: {} });

// @ts-expect-error One app is not a new one each time.
config({ create: createApp() });

// @ts-expect-error A Deed alone does not say what may change.
config({ create: () => createApp().deed });

config({
  create: createApp,
  // @ts-expect-error There is no such action.
  inputs: { "notes.remove": { note: "1" } },
});

config({
  create: createApp,
  // @ts-expect-error The id of a note is a text.
  inputs: { "notes.archive": { note: 1 } },
});
