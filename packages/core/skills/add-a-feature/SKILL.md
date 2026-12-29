---
name: add-a-feature
description: "Use when adding or changing something that people or agents can do in an app with `@priemskiyyy/deed`: a button, a menu row, a shortcut, a tool for an AI agent, a link or a quick action. Covers writing the action first, choosing its kind, rights and undo, using it in React, letting agents in with WebMCP, MCP or the AI SDK, and testing it with `attack`, `stress` and `deed lock`. Not for components that only show data."
metadata:
  purpose: "Teach that every new feature is an action first, with its words, rights, undo and an input that `attack` knows, before any button, key or agent uses it."
  type: core
  library: "@priemskiyyy/deed"
  library_version: "0.1.0"
sources:
  - src/action.ts
  - src/Deed.ts
  - src/agents/tools.ts
  - src/testing/attack.ts
  - src/testing/stress.ts
  - priemskiyyy/deed:docs/actions.md
  - priemskiyyy/deed:docs/react.md
  - priemskiyyy/deed:docs/agents.md
  - priemskiyyy/deed:docs/testing.md
requires: []
---

# Adding a feature

## Rules

- **Write the action first.** Then the button. A handler in a component that calls the API itself has no rights, no undo, no key and no agent.
- **Look for the list of the app** (`new Deed({ actions })`) and add to it. There is one Deed in an app. Never make a second one.
- **Give `attack` an input for it**, in the same change. An action that was not tried is reported. One with `choices` is tried with its own rows.
- **An `undo` puts back only what `run` changed**, and never the whole thing as it was before. Somebody else may have changed the rest.
- **Choose `kind` honestly.** `read` changes nothing at all. `final` cannot be taken back. Everything else is `change`. Never write `change` for something final so that nobody is asked: `deed lock --check` shows it.
- **Say why not in words.** `can` and `when` give `true` or a sentence for a person, never `false`.
- **Never let an answer fall away.** Match on `status` and end with `.exhaustive()`. A run never throws, so a `try` around it catches nothing.
- **Never answer a question for a person.** `confirm: () => true` belongs into tests only.
- **Do not widen `trust`**, and do not add a field to `output`, unless somebody asked for exactly that.
- **The server checks every right itself.** `can` is for the screen and for agents, and no wall.

## Steps

1. Write the action, in the file of its group.
2. Add its input to the tests, and to `deed.config.ts` when there is one.
3. Run the tests. `attack` says what is not true yet.
4. Use it: `useAction` for a button. The menu and the keys have it already.
5. Run `deed lock` when there is a `deed.lock.json`, read the lines with `!`, and say them to whoever reviews.

## The action

```ts
// src/actions/notes.ts
import { action } from "@priemskiyyy/deed";
import { z } from "zod";
import { api } from "src/api";
import type { User } from "src/api";

const input = z.object({
  note: z.string().describe("The id of a note, from notes_list"),
});

export const notes = {
  // It only looks. `output` names each field that an agent may hear.
  list: action({
    describe: "Lists all notes with their ids and titles",
    kind: "read",
    isUntrusted: true,
    output: z.object({
      notes: z.array(z.object({ id: z.string(), title: z.string() })),
    }),
    run: () => ({ notes: api.list() }),
  }),
  // It can be taken back.
  archive: action({
    title: () => "Archive",
    keys: "E",
    describe: "Archives one note. It can be brought back.",
    kind: "change",
    input,
    can: (user: User) => user.isOwner || "Only the owner can do this",
    when: ({ note }) => api.has(note) || "It is archived already",
    run: ({ note }) => api.archive(note),
    undo: ({ note }) => api.restore(note),
  }),
  // Only for people: without `describe` no agent sees it. A component does it.
  find: action({ title: () => "Find a note", keys: "Mod+F" }),
};
```

| Question                                      | Then                                                        |
| --------------------------------------------- | ----------------------------------------------------------- |
| Should an agent be able to do it?             | `describe` and `kind`. Otherwise leave both out             |
| Does the answer have words of other people?   | `isUntrusted: true`                                         |
| Can it be brought back?                       | `undo`. It gets the input, and what `run` gave back         |
| Can it never be brought back?                 | `kind: "final"`, and no `undo`                              |
| Does only a screen know how, such as a focus? | No `run`. The component calls `useOn`                       |
| Would the menu have to ask "which one"?       | `choices`, one row for each                                 |
| Does somebody have to type something first?   | Two actions: one without `run` opens the form, one does it  |
| Does a link open it?                          | `kind: "read"` if it only shows something, or the link asks |

## The Deed

```ts
// src/deed.ts
import { Deed } from "@priemskiyyy/deed";
import type {} from "@priemskiyyy/deed-react";
import { notes } from "src/actions/notes";
import { api } from "src/api";

export const createDeed = () =>
  new Deed({ who: () => api.user(), watch: [api], actions: { notes } });

export const deed = createDeed();

declare module "@priemskiyyy/deed-react" {
  interface Register {
    deed: typeof deed;
  }
}
```

There is one `declare module` in an app. The empty import belongs to it: without it TypeScript says TS2664. When `useAction` wants a `Handle<unknown>`, this file is not a part of the program.

`can` and `when` may answer with a decision of `@priemskiyyy/grant`, such as `when: ({ ticket }, { rights }) => rights.ticket.close(find(ticket))`. Then the Deed needs `explain`, with words for each reason, and `grant.rights` in `watch`. While nobody knows the rights, the state is `unclear`: show that the button waits. Your server has to ask the same rules again. `docs/rights.md` in the repository has the whole way.

`watch` has everything that changes what `can`, `when` or a title says. When a button shows what was true a moment ago, something is missing there.

## In React

```tsx
import { useAction, useDeed, useOn } from "@priemskiyyy/deed-react";
import { useRef } from "react";

export const Archive = ({ note }: { note: string }) => {
  const deed = useDeed();
  const { archive } = deed.do.notes;
  const { title, state, why, run } = useAction(archive, { note });

  return (
    <button disabled={state !== "ready"} title={why ?? undefined} onClick={run}>
      {title}
    </button>
  );
};

export const Search = () => {
  const deed = useDeed();
  const field = useRef<HTMLInputElement>(null);

  useOn(deed.do.notes.find, { run: () => field.current?.focus() });

  return <input ref={field} aria-label="Find a note" />;
};
```

Something final, and each change of an agent, needs one component with `useQuestion` that is always there. Without it the answer is no.

## From code

```ts
import { match } from "ts-pattern";
import { deed } from "src/deed";

export const archive = async (note: string) =>
  match(await deed.do.notes.archive({ note }))
    .with({ status: "done" }, () => null)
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

## Agents

```ts
import { mcp, tools, webmcp } from "@priemskiyyy/deed/agents";
import type { User } from "src/api";
import { deed } from "src/deed";

// In the browser.
export const inBrowser = webmcp(deed, { trust: "ask" });

// On a server, one for each request and never one for all.
export const forRequest = (user: User) => mcp(deed.for(user));

// For the AI SDK and everything else without a protocol.
export const forChat = (user: User) => tools(deed.for(user));
```

On a server nobody sees a question, so `call` and `run` take `confirm`, which asks through the client. Read `docs/agents.md` in the repository before you write one.

## Tests

```ts
import { attack, stress } from "@priemskiyyy/deed/testing";
import { expect, test } from "vitest";
import { api } from "src/api";
import { createDeed } from "src/deed";

const createApp = () => {
  api.reset();

  return { deed: createDeed(), state: () => api.list() };
};

// A new action gets a line here.
const inputs = { "notes.archive": [{ note: "1" }, { note: "2" }] };

test("every action is what it says it is", async () => {
  expect(await attack(createApp, { inputs })).toEqual([]);
});

test("no note is lost, whatever happens", async () => {
  const { broken, untouched } = await stress(createApp, { inputs });

  expect(broken).toBe(null);
  // Only a component does this one.
  expect(untouched).toEqual(["notes.find"]);
});
```

| It says                                          | Do                                                                                 |
| ------------------------------------------------ | ---------------------------------------------------------------------------------- |
| `was not tried. Give inputs[...]`                | Add an input that works in a new app                                               |
| `says that it only reads, and it changes`        | The `kind` is wrong, or `state` has something that changes by itself, like a clock |
| `The undo of ... does not bring everything back` | The undo is wrong. Do not take the field out of `state`                            |
| `does not say to an agent what ... is`           | `.describe()` on this field                                                        |
| `Broken in life 34`                              | Run the line behind `Once more`, and read the story from the top                   |

## The file behind the samples

```ts
// src/api.ts
export type User = { id: string; isOwner: boolean };

const ada: User = { id: "ada", isOwner: true };
const listeners = new Set<() => void>();
const archived = new Set<string>();

const all = [
  { id: "1", title: "Milk" },
  { id: "2", title: "The trip" },
];

const tell = () => {
  for (const listener of listeners) {
    listener();
  }
};

export const api = {
  user: () => ada,
  list: () => all.filter(({ id }) => !archived.has(id)),
  has: (id: string) => api.list().some((note) => note.id === id),
  archive: (id: string) => {
    archived.add(id);
    tell();
  },
  restore: (id: string) => {
    archived.delete(id);
    tell();
  },
  reset: () => {
    archived.clear();
  },
  subscribe: (listener: () => void) => {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  },
};
```
