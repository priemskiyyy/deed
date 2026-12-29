// Typechecked, never run: what `action()` and `new Deed()` accept, and what comes back.
import { toStandardJsonSchema } from "@valibot/to-json-schema";
import { type } from "arktype";
import { Schema as EffectSchema } from "effect";
import { action } from "src/action";
import { Deed } from "src/Deed";
import type { Actions } from "src/types/Actions";
import type { AnyDeed } from "src/types/AnyDeed";
import type { DeedEvent } from "src/types/DeedEvent";
import type { Given } from "src/types/Given";
import type { Options } from "src/types/Options";
import type { OutOf } from "src/types/OutOf";
import type { QuestionOf } from "src/types/QuestionOf";
import type { Schema } from "src/types/Schema";
import type { State } from "src/types/State";
import type { WhoOf } from "src/types/WhoOf";
import { match } from "ts-pattern";
import * as v from "valibot";
import { expectTypeOf } from "vitest";
import { z } from "zod";

type User = { id: string; isOwner: boolean };
type Glyph = "box" | "sun";

declare const user: User;
declare const box: Glyph;
declare const chosen: string | undefined;
declare const showTryAgain: () => void;
declare const showResult: (result: unknown) => void;

const note = z.object({ note: z.string() });

const deed = new Deed({
  who: () => user,
  actions: {
    notes: {
      archive: action({
        title: () => "Archive",
        icon: box,
        keys: "E",
        describe: "Archives one note",
        kind: "change",
        input: note,
        can: (who: User) => who.isOwner || "Only the owner",
        when: ({ note }, who) => {
          expectTypeOf(note).toEqualTypeOf<string>();
          expectTypeOf(who).toEqualTypeOf<User>();

          return true;
        },
        run: async ({ note }, { who, signal, from }) => {
          expectTypeOf(who).toEqualTypeOf<User>();
          expectTypeOf(signal).toEqualTypeOf<AbortSignal>();
          expectTypeOf(from).toEqualTypeOf<string>();

          return { was: note.length };
        },
        undo: (_, result) => {
          expectTypeOf(result).toEqualTypeOf<{ was: number }>();
        },
      }),
      find: action({ title: () => "Find" }),
      move: action({
        title: () => "Move",
        input: z.object({
          note: z.string(),
          folder: z.string().nullable(),
          at: z.number().default(0),
        }),
        run: ({ at }) => {
          expectTypeOf(at).toEqualTypeOf<number>();

          return at;
        },
      }),
      count: action({
        describe: "Counts all notes",
        kind: "read",
        output: z.object({ count: z.number() }),
        run: () => ({ count: 5, secret: "x" }),
      }),
    },
    theme: {
      set: action({
        title: () => "Theme",
        input: z.object({ theme: z.enum(["light", "dark"]) }),
        choices: () => [
          { id: "dark", title: "Dark", input: { theme: "dark" } },
        ],
        run: () => {},
      }),
    },
  },
  confirm: (question) => {
    if (question.action === "notes.archive") {
      expectTypeOf(question.input).toEqualTypeOf<{ note: string }>();
    }

    return true;
  },
  onEvent: ({ action, who }) => {
    expectTypeOf(action).toEqualTypeOf<Id>();
    expectTypeOf(who).toEqualTypeOf<User>();
  },
});

type Id =
  "notes.archive" | "notes.find" | "notes.move" | "notes.count" | "theme.set";

const { archive, find, move } = deed.do.notes;

// ---- What is right.

const outcome = await archive({ note: "1" });

match(outcome)
  .with({ status: "done" }, ({ result, undo }) => {
    expectTypeOf(result).toEqualTypeOf<{ was: number }>();
    expectTypeOf(undo).not.toBeAny();
  })
  .with(
    { status: "denied" },
    { status: "unfit" },
    { status: "unclear" },
    ({ why }) => {
      expectTypeOf(why).toEqualTypeOf<string>();
    },
  )
  .with({ status: "invalid" }, ({ issues }) => {
    expectTypeOf(issues).toEqualTypeOf<string[]>();
  })
  .with({ status: "refused" }, { status: "absent" }, () => {})
  .with({ status: "failed" }, showTryAgain)
  .exhaustive();

const isShown: { [Name in State]: boolean } = {
  ready: true,
  incomplete: false,
  denied: true,
  unfit: true,
  unclear: true,
  absent: false,
};

expectTypeOf(isShown).toEqualTypeOf<{ [Name in State]: boolean }>();

await find();
await move({ note: "1", folder: null });
await archive.press();
await archive.press({ note: "1" }, "palette");
// Nothing is chosen yet, and what is selected fills it.
await archive.press({ note: chosen });
deed.select({ note: chosen });
await deed.run("whatever comes from a link", {});
await deed.run("notes.archive", {}, { from: "siri", isAsked: true });

await deed.run(
  "notes.archive",
  { note: "1" },
  {
    from: "mcp",
    confirm: ({ title, input }) => {
      expectTypeOf(title).toEqualTypeOf<string>();
      expectTypeOf(input).toEqualTypeOf<unknown>();

      return true;
    },
  },
);

// Only a yes is a yes, and a word is none.
await deed.run(
  "notes.archive",
  {},
  // @ts-expect-error A person says `true` or `false`.
  { from: "mcp", confirm: () => "yes" },
);

expectTypeOf(await move({ note: "1", folder: "2" })).toExtend<
  { status: "done"; result: number } | { status: string }
>();

deed.select({ note: "1", folder: null });
expectTypeOf(deed.selected()).toEqualTypeOf<{
  note?: string | null | undefined;
  folder?: string | null | undefined;
  at?: number | null | undefined;
  theme?: "light" | "dark" | null | undefined;
}>();

const [row] = deed.offers();

expectTypeOf(row?.action).toEqualTypeOf<Id | undefined>();
expectTypeOf(row?.icon).toEqualTypeOf<Glyph | undefined>();
expectTypeOf(deed.last()?.action).toEqualTypeOf<Id | undefined>();
expectTypeOf<WhoOf<typeof deed.options.actions>>().toEqualTypeOf<User>();
expectTypeOf(deed.for(user)).toEqualTypeOf<typeof deed>();

const question = deed.question();

// The name of the action says what is asked about.
if (question?.action === "theme.set") {
  expectTypeOf(question.input).toEqualTypeOf<{ theme: "light" | "dark" }>();
}

const look = archive.look();

expectTypeOf(look.icon).toEqualTypeOf<Glyph | undefined>();

if (look.state === "denied") {
  expectTypeOf(look.why).toEqualTypeOf<string>();
} else if (look.state === "ready") {
  expectTypeOf(look.why).toEqualTypeOf<null>();
}

find.on({ run: () => {} });
move.on({
  run: ({ folder }) => {
    expectTypeOf(folder).toEqualTypeOf<string | null>();
  },
  choices: () => [{ id: "a", title: "A", input: { note: "1", folder: "2" } }],
});

// What needs nothing and has no icon says so, also inside a list.
expectTypeOf<
  keyof Given<typeof deed.options.actions.notes.find>
>().toEqualTypeOf<never>();
await find({});
expectTypeOf(find.look().icon).toEqualTypeOf<undefined>();

// A schema of one's own, where what comes out is what went in.
expectTypeOf<OutOf<Schema<{ note: string }>>>().toEqualTypeOf<{
  note: string;
}>();

// Whoever writes tools takes any Deed.
expectTypeOf(deed).toExtend<AnyDeed>();

// Every library that agreed on it, for what goes in and for what comes out.
expectTypeOf(note).toExtend<Schema>();

const rename = new Deed({
  actions: {
    a: {
      zod: action({
        title: () => "a",
        input: z.object({ title: z.string() }),
        run: ({ title }) => title,
      }),
      arktype: action({
        title: () => "b",
        input: type({ title: "string" }),
        run: ({ title }) => title,
      }),
      valibot: action({
        title: () => "c",
        input: toStandardJsonSchema(v.object({ title: v.string() })),
        run: ({ title }) => title,
      }),
      effect: action({
        title: () => "d",
        input: EffectSchema.toStandardSchemaV1(
          EffectSchema.toStandardJSONSchemaV1(
            EffectSchema.Struct({ title: EffectSchema.String }),
          ),
        ),
        run: ({ title }) => title,
      }),
    },
  },
});

for (const one of Object.values(rename.do.a)) {
  await one({ title: "x" });
}

// Two rights about the same person, and one that nobody asks for.
new Deed({
  who: () => user,
  actions: {
    a: {
      b: action({ title: () => "b", can: (who: { id: string }) => who.id }),
      c: action({ title: () => "c", can: (who: User) => who.isOwner || "no" }),
      d: action({ title: () => "d" }),
    },
  },
});

// Nobody is signed in, or there are two kinds of person. A right that asks about all of them gets all of them.
declare const signedIn: User | null | undefined;
declare const person: User | { invitedBy: string };

const members = new Deed({
  who: () => signedIn,
  onEvent: ({ who }) => {
    expectTypeOf(who).toEqualTypeOf<
      (User & { id: string }) | null | undefined
    >();
  },
  actions: {
    a: {
      b: action({
        title: () => "b",
        can: (who: User | null | undefined) => who?.isOwner || "no",
        when: (_, who) => who !== null || "Sign in first",
        run: (_, { who }) => {
          expectTypeOf(who).toEqualTypeOf<User | null | undefined>();
        },
      }),
      c: action({
        title: () => "c",
        can: (who: { id: string } | null | undefined) => who?.id ?? "no",
      }),
    },
  },
});

members.for(null);

new Deed({
  who: () => person,
  actions: {
    a: {
      b: action({
        title: () => "b",
        can: (who: User | { invitedBy: string }) => "isOwner" in who || "no",
      }),
    },
  },
});

// Functions that stand elsewhere.
const confirm: Options<typeof deed.options.actions>["confirm"] = (question) =>
  question.action !== "theme.set" || question.input.theme === "dark";

const onEvent: Options<typeof deed.options.actions>["onEvent"] = ({ type }) => {
  expectTypeOf(type).toEqualTypeOf<"run" | "undo">();
};

const keys: Options<typeof deed.options.actions>["keys"] = (_, chosen) =>
  chosen;

new Deed({ ...deed.options, confirm, onEvent, keys });

// The keys that somebody chose, by the name of the action.
new Deed({
  keys: (id, keys) => {
    expectTypeOf(id).toEqualTypeOf<"a.b" | "a.c">();
    expectTypeOf(keys).toEqualTypeOf<string | null>();

    if (id === "a.b") {
      return "Shift+B";
    }

    return keys;
  },
  actions: {
    a: {
      b: action({ title: () => "b", keys: "B" }),
      c: action({ title: () => "c" }),
    },
  },
});

const written = { a: { b: { title: () => "x" } } } satisfies Actions;

expectTypeOf(new Deed({ actions: written }).offers()[0]?.action).toEqualTypeOf<
  "a.b" | undefined
>();

// ---- What is wrong does not compile.

// @ts-expect-error the note is forgotten
await archive();

// @ts-expect-error a wrong name
await archive({ nota: "1" });

// @ts-expect-error it needs nothing
await find({ note: "1" });

// @ts-expect-error a button may leave something out, and not write it wrong
await archive.press({ nota: "1" });

// @ts-expect-error a note is a text, whatever else can be selected
deed.select({ note: 5 });

// @ts-expect-error nothing with a `nota` can be selected
deed.select({ nota: "1" });

// @ts-expect-error an agent has to know what it does to things
action({ describe: "Archives one note", run: () => {} });

// @ts-expect-error what is final cannot be taken back
action({ title: () => "Delete", kind: "final", undo: () => {} });

// @ts-expect-error what reads has nothing to take back
action({ title: () => "Count", kind: "read", run: () => 1, undo: () => {} });

action({
  title: () => "Theme",
  input: z.object({ theme: z.enum(["light", "dark"]) }),
  // @ts-expect-error no such choice
  choices: () => [{ id: "x", title: "X", input: { theme: "blue" } }],
  run: () => {},
});

// @ts-expect-error the rights need to know who it is
new Deed({
  actions: {
    a: {
      b: action({ title: () => "x", can: (who: User) => who.isOwner || "" }),
    },
  },
});

// @ts-expect-error a reason is a text, and not a false
action({ title: () => "x", can: (who: User) => who.isOwner, run: () => {} });

new Deed({
  // @ts-expect-error somebody else than the rights are about
  who: () => ({ id: 5 }),
  actions: {
    a: {
      b: action({ title: () => "x", can: (who: User) => who.isOwner || "" }),
    },
  },
});

new Deed({
  // @ts-expect-error one of the rights knows nobody who is signed out
  who: () => signedIn,
  actions: {
    a: {
      b: action({
        title: () => "b",
        can: (who: User | null | undefined) => who?.isOwner || "no",
      }),
      c: action({ title: () => "c", can: (who: User) => who.isOwner || "no" }),
    },
  },
});

type Only<Id extends string> = Extract<
  QuestionOf<typeof deed.options.actions>,
  { action: Id }
>;

new Deed({
  ...deed.options,
  // @ts-expect-error it asks about one action, and not about the others
  confirm: (question: Omit<Only<"notes.archive">, "answer">) =>
    question.input.note !== "",
});

new Deed({
  ...deed.options,
  // @ts-expect-error an undo is told as well
  onEvent: ({ outcome }: Extract<DeedEvent<Id, User>, { type: "run" }>) =>
    outcome.status,
});

new Deed({
  ...deed.options,
  // @ts-expect-error the others have keys as well
  keys: (_: "notes.archive", keys) => keys,
});

// @ts-expect-error no such action
await deed.do.notes.archiv();

// @ts-expect-error a component does what the action says, with what it says
archive.on({ run: ({ nota }) => nota });

action({
  describe: "Counts all notes",
  kind: "read",
  // @ts-expect-error an agent would hear only that it is done, because `run` gives something else
  output: z.object({ count: z.number() }),
  run: () => ({ count: "five" }),
});

// @ts-expect-error what an agent hears needs an action that it sees
action({ title: () => "x", isUntrusted: true, run: () => {} });

// @ts-expect-error an input has names
action({ title: () => "x", input: z.string(), run: () => {} });

// @ts-expect-error an outcome is looked at before its result is used
showResult(outcome.result);

match(outcome)
  .with({ status: "done" }, () => {})
  // @ts-expect-error six others can come of it too
  .exhaustive();
