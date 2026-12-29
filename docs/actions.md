---
title: "Actions"
description: "What an action can say, what comes of it, and how a yes, an undo, a choice and a key work."
---

# Actions

An action is an object. `action()` finds out its types, and everything else is a field you may leave out.

| Field         | For                                                                                                   |
| ------------- | ----------------------------------------------------------------------------------------------------- |
| `title`       | People: the menu, the button, the list of shortcuts                                                   |
| `icon`        | Whatever your menu draws                                                                              |
| `keywords`    | Other words that somebody may look for                                                                |
| `keys`        | A shortcut, in the grammar of whoever listens for keys                                                |
| `describe`    | Agents. Without it no agent sees the action                                                           |
| `kind`        | `read`, `change` or `final`. It has to be there with `describe`, and without it an action is a change |
| `input`       | A schema. What comes from outside is checked before anything runs                                     |
| `output`      | A schema for what an agent hears of the result                                                        |
| `isUntrusted` | The answer has words of other people in it, and an agent must not obey them                           |
| `can`         | Whether this person may do it at all. `true`, why not, or [a decision](./rights.md)                   |
| `when`        | Whether it makes sense for this very thing. The same answers                                          |
| `choices`     | One row in the menu for each, instead of one that would have to ask                                   |
| `run`         | What it does. Without it, a component does it while it is on the screen                               |
| `undo`        | How it is taken back                                                                                  |

`title`, `keywords` and `choices` are functions, so that they follow the language and the data.

`who` of the Deed has to fit every `can`. Where it may be `null`, because nobody is signed in, each of them takes `User | null` and says what to do: `can: (user: User | null) => user !== null || "Sign in first"`.

## One file for each part of the app

```ts
// src/actions/notes.ts
import { action } from "@priemskiyyy/deed";
import { z } from "zod";
import { api } from "src/api";
import type { User } from "src/api";

const input = z.object({ note: z.string().describe("The id of a note") });
const isOwner = (user: User) => user.isOwner || "Only the owner can do this";

export const notes = {
  archive: action({
    title: () => "Archive",
    describe: "Archives one note. It can be brought back.",
    kind: "change",
    input,
    can: isOwner,
    when: ({ note }) => api.has(note) || "It is archived already",
    run: ({ note }) => api.archive(note),
    undo: ({ note }) => api.restore(note),
  }),
  remove: action({
    title: () => "Delete for good",
    describe: "Deletes one note for good",
    kind: "final",
    input,
    can: isOwner,
    run: ({ note }) => api.remove(note),
  }),
};
```

```ts
// src/deed.ts
import { Deed } from "@priemskiyyy/deed";
import { notes } from "src/actions/notes";
import { theme } from "src/actions/theme";
import { api } from "src/api";

export const deed = new Deed({
  who: () => api.user(),
  actions: { notes, theme },
});
```

The name of an action is its group and its own name: `notes.archive`. Everything about it is found by this name, with its types.

## What comes of it

```ts
import { match } from "ts-pattern";
import { deed } from "src/deed";

const outcome = await deed.do.notes.archive({ note: "1" });

export const words = match(outcome)
  .with({ status: "done" }, () => "Archived")
  .with(
    { status: "denied" },
    { status: "unfit" },
    { status: "unclear" },
    ({ why }) => why,
  )
  .with({ status: "invalid" }, ({ issues }) => issues.join(", "))
  .with({ status: "refused" }, { status: "absent" }, () => null)
  .with({ status: "failed" }, () => "That went wrong. Try it again.")
  .exhaustive();
```

| `status`  | Means                                                                                    | Has              |
| --------- | ---------------------------------------------------------------------------------------- | ---------------- |
| `done`    | It ran                                                                                   | `result`, `undo` |
| `invalid` | The input does not fit                                                                   | `issues`         |
| `denied`  | Not this person                                                                          | `why`            |
| `unfit`   | Not this thing, or not now                                                               | `why`            |
| `unclear` | [Nobody knows yet](./rights.md#while-nobody-knows) whether it may be done, so it was not | `why`            |
| `refused` | Nobody said yes to it                                                                    |                  |
| `absent`  | Whoever does it is not on the screen                                                     |                  |
| `failed`  | `run` threw                                                                              | `error`          |

`undo` is `null` for an action that has none. `done` with a result that does not fit its `output` is still `done`: you get the result, an agent hears no word of it, and `onError` hears `RESULT_UNFIT`.

`deed.run("notes.archive", input, { from })` does the same by name, for a link or a quick action. It has one answer more, `unknown`.

### What `run` gets

The input, and then an object with three things: `who` wants it, `from` where, and a `signal` that ends once everybody who wanted it gave up. Only agents give up. Say `Context` with your own person for its type:

```ts
import { action } from "@priemskiyyy/deed";
import type { Context } from "@priemskiyyy/deed";
import { z } from "zod";
import { api } from "src/api";
import type { User } from "src/api";

export const sign = action({
  title: () => "Sign",
  input: z.object({ note: z.string() }),
  run: ({ note }, { who, from, signal }: Context<User>) =>
    api.sign(note, { by: who.id, from, signal }),
});
```

On a server `who` is the person of this request, from `deed.for(user)`. `undo` gets the same object as its third argument.

### Pressed twice

While an action runs, a second press for the same input joins in and gets the same answer. For another note it is another run.

A press never waits for the answer to an agent. When an agent has asked to archive a note and nobody has answered yet, the button still works. When a person says yes to the agent while the same thing is being done already, it is done once, and both get the answer.

`run` gets the very object that you pressed with, or what the schema made of it, and `undo` gets the same one. Deed makes no copy, so `rows.indexOf(row)` finds the row. Do not use one object for two presses and change it in between: a `run` that still waits for something, and the undo of the first, would then be about the second.

## A yes first

What is `final` asks a person each time, whoever wants it. The question is drawn by a component with [`useQuestion`](./react.md#the-question), or answered by a function of yours:

```ts
import { Deed } from "@priemskiyyy/deed";
import { notes } from "src/actions/notes";
import { api } from "src/api";

export const deed = new Deed({
  who: () => api.user(),
  actions: { notes },
  confirm: ({ title, from }) => window.confirm(`${title}? (${from})`),
});
```

Without either the answer is no, and `onError` hears of it with the code `NOBODY_TO_ASK`.

After the yes, `can` and `when` are asked again. Somebody may have thought about it for a minute. And a yes counts only for what was asked: when somebody changed the input meanwhile, the outcome is `unfit`, and nothing is done. Deed sees that in fields, lists, dates, maps and sets. It does not look into a file, a `URL` or an object of a class of yours, so ask about an id, and not about such an object.

## Taking it back

An action with an `undo` can be taken back once: by whoever pressed, with `outcome.undo`, or as the last thing that happened, with `deed.undo()`. `undo` gets the input, and what `run` gave back:

```ts
import { action } from "@priemskiyyy/deed";
import { z } from "zod";
import { api } from "src/api";

export const add = action({
  title: () => "New note",
  input: z.object({ title: z.string() }),
  run: ({ title }) => api.add(title),
  // The id of the new note, with its type.
  undo: (_, id) => api.remove(id),
});
```

Only a change has an `undo`. What reads has nothing to take back, and what is final cannot be. It does not compile, and where the types do not see it, making the Deed throws.

- **Put back only what `run` changed.** Between the two somebody else may have changed the title of the same note. An undo that writes the whole note back takes that away as well.
- **An undo asks no rights.** Whoever did it may take it back, also when "leave the team" took their own right away. Your server has the last word.
- **An undo that failed can be tried again.**
- **When somebody else logs in, call `deed.reset()`.** Nobody takes back what somebody else did.

### When it is too late

The note was archived, and then another tab deleted it. An undo that throws is `failed`, and an error of your own says which kind it is:

```ts
import { action, Deed } from "@priemskiyyy/deed";
import { z } from "zod";
import { api } from "src/api";

export class TooLate extends Error {}

export const deed = new Deed({
  actions: {
    notes: {
      archive: action({
        title: () => "Archive",
        input: z.object({ note: z.string() }),
        run: ({ note }) => api.archive(note),
        undo: ({ note }) => {
          if (!api.isArchived(note)) {
            throw new TooLate("Somebody deleted it meanwhile");
          }

          return api.restore(note);
        },
      }),
    },
  },
});

export const takeBack = async () => {
  const undone = await deed.undo();

  if (undone?.status !== "failed") {
    return null;
  }

  return undone.error instanceof TooLate
    ? undone.error.message
    : "That went wrong. Try it again.";
};
```

[`stress`](./testing.md#stress-random-lives) wants to know that this one is fine: `mayFail: (error) => error instanceof TooLate`.

## A row for each choice

"Change the theme" would have to ask which one. With `choices` the menu has a row for each:

```ts
// src/actions/theme.ts
import { action } from "@priemskiyyy/deed";
import { z } from "zod";
import { api } from "src/api";

const themes = z.enum(["light", "dark"]);

export const theme = {
  set: action({
    title: () => "Theme",
    input: z.object({ theme: themes }),
    choices: () =>
      themes.options.map((option) => ({
        id: option,
        title: `Use the ${option} theme`,
        input: { theme: option },
      })),
    run: ({ theme }) => api.setTheme(theme),
  }),
};
```

Rows from data that a screen has read come from the component, with [`useOn`](./react.md#a-component-that-does-it).

## When somebody has to type first

A new title cannot be a row. An action that needs one is `incomplete` in the menu and on its key, for ever. Write two: one that opens the form, without a `run`, and one that the form presses. An agent gets only the second one, because it needs no form:

```ts
import { action } from "@priemskiyyy/deed";
import { z } from "zod";
import { api } from "src/api";

const note = z.string().describe("The id of a note");

export const titles = {
  // The menu and the key. A component opens its form with `useOn`.
  edit: action({
    title: () => "Rename",
    keys: "R",
    kind: "read",
    input: z.object({ note }),
  }),
  // The form and agents. Without a title it is in no menu.
  rename: action({
    describe: "Gives one note another title",
    kind: "change",
    input: z.object({
      note,
      title: z.string().min(1).describe("The new title"),
    }),
    run: ({ note, title }) => api.rename(note, title),
  }),
};
```

## The keys that somebody chose

`keys` in an action is where it begins. People may choose others, and every button, menu and list shows them at once:

```ts
import { Deed } from "@priemskiyyy/deed";
import { notes } from "src/actions/notes";
import { api } from "src/api";

export const deed = new Deed({
  who: () => api.user(),
  // Whatever keeps them says when they change.
  watch: [api],
  actions: { notes },
  keys: (action, keys) => api.keysOf(action) ?? keys,
});
```

`null` takes a key away. Deed listens to no key itself: [React](./react.md#the-keys) shows how.

## What happened

```ts
import { Deed } from "@priemskiyyy/deed";
import { notes } from "src/actions/notes";
import { api } from "src/api";

export const deed = new Deed({
  who: () => api.user(),
  actions: { notes },
  onEvent: (event) => {
    api.track(event.action, event.type, event.outcome.status);
  },
  onError: (error) => {
    api.report(error);
  },
});
```

`onEvent` hears every run and every undo, with who wanted it, what came of it and `from` where: `button`, `menu`, `code`, `webmcp`, `mcp`, or what you wrote. **The input is in there as well.** Look at it before you write it down.

`onError` hears what is wrong with the app itself: a title that throws, a schema that no agent can read, a question that nobody draws. No button breaks because of it.

What Deed itself says is a `DeedError` with a `code`:

| `code`          | Means                                                                                                                         |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `WRONG_LIST`    | The list cannot work as it is written. It is thrown where the Deed is made. A decision without `explain` is told to `onError` |
| `NO_PROVIDER`   | A hook was called outside of `DeedProvider`. It is thrown there                                                               |
| `NOBODY_TO_ASK` | Something needs a yes, and nobody draws the question. The answer was no                                                       |
| `SCHEMA_WAITS`  | A schema answers with a promise, and a button has to know at once                                                             |
| `NOT_TELLABLE`  | A schema cannot be written as JSON Schema, so no agent sees the action                                                        |
| `RESULT_UNFIT`  | A result does not fit its `output`, so an agent heard only that it is done                                                    |
| `SOMEBODY_ELSE` | Somebody took back what was done before `reset()`. It is the `error` of that undo                                             |

## Mistakes that do not compile

An agent has to know what an action does to things:

```ts expect-error=TS2345
import { action } from "@priemskiyyy/deed";

// There is no `kind`.
export const empty = action({ describe: "Empties the bin", run: () => {} });
```

Nor does a wrong input, an answer that nobody handled, a `can` about another person, a decision that nobody has words for, an `output` that `run` does not give, an `undo` for something final, or the name of an action that does not exist. [All of them, with their messages](https://github.com/priemskiyyy/deed/blob/main/packages/core/contracts.messages.txt).

## The file behind the samples

```ts
// src/api.ts
export type User = { id: string; isOwner: boolean };

const ada: User = { id: "ada", isOwner: true };
const notes = new Map([["1", "Milk"]]);
const archive = new Map<string, string>();
const keys = new Map<string, string>();

const move = (
  id: string,
  from: Map<string, string>,
  to: Map<string, string>,
) => {
  to.set(id, from.get(id) ?? "");
  from.delete(id);
};

export const api = {
  user: () => ada,
  has: (id: string) => notes.has(id),
  archive: (id: string) => {
    move(id, notes, archive);
  },
  restore: (id: string) => {
    move(id, archive, notes);
  },
  isArchived: (id: string) => archive.has(id),
  rename: (id: string, title: string) => {
    notes.set(id, title);
  },
  sign: (
    id: string,
    { by, from }: { by: string; from: string; signal: AbortSignal },
  ) => {
    notes.set(id, `${notes.get(id) ?? ""} (${by}, ${from})`);
  },
  add: (title: string) => {
    const id = `${notes.size + archive.size + 1}`;

    notes.set(id, title);

    return id;
  },
  remove: (id: string) => {
    notes.delete(id);
    archive.delete(id);
  },
  setTheme: (theme: "light" | "dark") => {
    document.documentElement.dataset["theme"] = theme;
  },
  keysOf: (action: string) => keys.get(action),
  track: (...words: string[]) => {
    console.info(words.join(" "));
  },
  report: (error: unknown) => {
    console.error(error);
  },
  subscribe: (listener: () => void) => {
    window.addEventListener("storage", listener);

    return () => {
      window.removeEventListener("storage", listener);
    };
  },
};
```
