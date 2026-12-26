---
title: "Getting started"
description: "Write one action, press it from a button and from code, and test it."
---

# Getting started

::: warning The first version
[What was checked](./verification.md) says what you can rely on, and what nobody has seen yet.
:::

## Install

```sh
pnpm add @priemskiyyy/deed @priemskiyyy/deed-react zod
pnpm add -D @priemskiyyy/deed-cli
```

The samples use Zod for the schemas and [`ts-pattern`](https://github.com/gvergnaud/ts-pattern) to match answers. `src/` is an alias for your own folder. You need none of them: any library with Standard Schema and Standard JSON Schema works, such as Valibot, ArkType or Effect.

## Your app, as it is

Deed does not keep your data. It calls what you have. Here that is a list of notes in memory:

```ts
// src/library.ts
export type Note = { id: string; title: string; isArchived: boolean };

const FIRST: Note[] = [
  { id: "1", title: "Milk", isArchived: false },
  { id: "2", title: "The trip", isArchived: false },
];

export const createLibrary = () => {
  const listeners = new Set<() => void>();
  let notes = FIRST;

  return {
    list: () => notes,
    find: (id: string) => notes.find((note) => note.id === id),
    archive: (id: string, isArchived: boolean) => {
      notes = notes.map((note) =>
        note.id === id ? { ...note, isArchived } : note,
      );

      for (const listener of listeners) {
        listener();
      }
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };
};
```

## Write the list

A function that makes a new app each time is what tests need later, so begin with one:

```ts
// src/createApp.ts
import { action, Deed } from "@priemskiyyy/deed";
import { z } from "zod";
import { createLibrary } from "src/library";

export const createApp = () => {
  const library = createLibrary();
  const input = z.object({ note: z.string().describe("The id of a note") });

  const deed = new Deed({
    watch: [library],
    actions: {
      notes: {
        archive: action({
          title: () => "Archive",
          keys: "E",
          input,
          when: ({ note }) =>
            library.find(note)?.isArchived === false ||
            "It is archived already",
          run: ({ note }) => {
            library.archive(note, true);
          },
          undo: ({ note }) => {
            library.archive(note, false);
          },
        }),
      },
    },
  });

  return { deed, library, state: () => library.list() };
};
```

- `input` is checked before anything runs. What does not fit is an answer, and no error.
- `when` says why not in words, for the button, the menu and an agent alike.
- `undo` puts it back. Whoever pressed gets a way to take it back once.
- `watch` tells Deed when to look again. Without it a button may show what was true before.

## Use it

```ts
// src/deed.ts
import type {} from "@priemskiyyy/deed-react";
import { createApp } from "src/createApp";

export const { deed, library } = createApp();

declare module "@priemskiyyy/deed-react" {
  interface Register {
    deed: typeof deed;
  }
}
```

The last lines tell the hooks which app they are in. The empty import is for TypeScript, which adds only to a module that it has seen.

When you forget them, or the file is not a part of your program, your app is `any` Deed and the names of your actions are gone. Then `useAction(archive)` says `is not assignable to parameter of type 'Handle<unknown>'`. The mistake is here and not there.

```tsx
import {
  DeedProvider,
  useAction,
  useDeed,
  useUndo,
} from "@priemskiyyy/deed-react";
import { useSyncExternalStore } from "react";
import { deed, library } from "src/deed";
import type { Note } from "src/library";

const Row = ({ note }: { note: Note }) => {
  const deed = useDeed();
  const { archive } = deed.do.notes;
  const { title, state, run } = useAction(archive, { note: note.id });

  return (
    <li>
      {note.title}
      <button disabled={state !== "ready"} onClick={run}>
        {title}
      </button>
    </li>
  );
};

const Notes = () => {
  const notes = useSyncExternalStore(library.subscribe, library.list);
  const last = useUndo();

  return (
    <>
      <ul>
        {notes.map((note) => (
          <Row key={note.id} note={note} />
        ))}
      </ul>
      {last === null ? null : (
        <button onClick={last.undo}>{`Undo: ${last.title}`}</button>
      )}
    </>
  );
};

export const App = () => (
  <DeedProvider deed={deed}>
    <Notes />
  </DeedProvider>
);
```

## Test it

```ts
import { attack, stress } from "@priemskiyyy/deed/testing";
import { expect, test } from "vitest";
import { createApp } from "src/createApp";

const inputs = { "notes.archive": [{ note: "1" }, { note: "2" }] };

test("every action is what it says it is", async () => {
  expect(await attack(createApp, { inputs })).toEqual([]);
});

test("no note is lost, whatever happens", async () => {
  const { broken, untouched } = await stress(createApp, { inputs });

  expect(broken).toBe(null);
  expect(untouched).toEqual([]);
});
```

The first test does each action once and holds it to its words. The second one lives fifty random lives, with people and agents at the same time. [Testing](./testing.md) shows what they find, and how to press a button in a test.

Next: [what an action can say](./actions.md), [React](./react.md) or [agents](./agents.md).
