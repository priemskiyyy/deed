---
title: "React"
description: "Buttons, the menu, the keys, the question, the selection and undo, in a few lines each."
---

# React

`@priemskiyyy/deed-react` has a provider and seven hooks. It draws nothing. It needs React 19.

| Hook                       | Gives                                                       |
| -------------------------- | ----------------------------------------------------------- |
| `useDeed()`                | The Deed of this tree, and with `.do` every action          |
| `useAction(action, input)` | Everything that a button needs                              |
| `useOffers()`              | The rows of the menu, which are also the shortcuts          |
| `useSelect(selection)`     | Nothing. It says what every key and every row is about      |
| `useOn(action, { run })`   | Nothing. This component does it, for as long as it is there |
| `useQuestion()`            | What a person is asked now, or `null`                       |
| `useUndo()`                | The last thing that can be taken back, or `null`            |

## Set it up

```ts
// src/deed.ts
import { action, Deed } from "@priemskiyyy/deed";
import type {} from "@priemskiyyy/deed-react";
import { z } from "zod";
import { library } from "src/library";

const input = z.object({ note: z.string() });

export const deed = new Deed({
  watch: [library],
  actions: {
    notes: {
      archive: action({
        title: () => "Archive",
        keys: "E",
        input,
        when: ({ note }) => library.has(note) || "It is archived already",
        run: ({ note }) => library.archive(note),
        undo: ({ note }) => library.restore(note),
      }),
      open: action({ title: () => "Open", kind: "read", input }),
    },
    app: { menu: action({ title: () => "Show the menu", keys: "Mod+K" }) },
  },
});

declare module "@priemskiyyy/deed-react" {
  interface Register {
    deed: typeof deed;
  }
}
```

The last lines give every hook the types of your app. TypeScript can only add to an `interface`, so a `type` does not work here, and only to a module that it has seen, so the empty import has to stay.

```tsx
import { DeedProvider } from "@priemskiyyy/deed-react";
import { deed } from "src/deed";
import { Page } from "src/Page";

export const App = () => (
  <DeedProvider deed={deed}>
    <Page />
  </DeedProvider>
);
```

## A button

```tsx
// src/Archive.tsx
import { useAction, useDeed } from "@priemskiyyy/deed-react";

export const Archive = ({ note }: { note: string }) => {
  const deed = useDeed();
  const { archive } = deed.do.notes;
  const { title, state, why, isRunning, run } = useAction(archive, { note });

  return (
    <button
      disabled={state !== "ready" || isRunning}
      title={why ?? undefined}
      onClick={run}
    >
      {title}
    </button>
  );
};
```

`state` is `ready`, `incomplete`, `denied`, `unfit`, `unclear` or `absent`. `why` has the words for `denied`, `unfit` and `unclear`, and it is `null` for the others. [`unclear`](./rights.md#while-nobody-knows) says that nobody knows yet, so show that the button waits. Of a hundred rows, only those render that say something else.

## The menu

```tsx
// src/Menu.tsx
import { useOffers } from "@priemskiyyy/deed-react";

export const Menu = () => {
  const offers = useOffers();

  return (
    <ul>
      {offers.flatMap(({ id, title, keys, state, why, run }) => {
        // Nobody on this screen does it, or nobody said to which note.
        if (state === "absent" || state === "incomplete") {
          return [];
        }

        return [
          <li key={id}>
            <button disabled={state !== "ready"} onClick={run}>
              {title} {keys} {why}
            </button>
          </li>,
        ];
      })}
    </ul>
  );
};
```

Each row also has its `group`, its `icon` and its `keywords`, for a menu that people can search. Give `icon` a component, a name, or an element that is made once, outside of a component. An element that is made while rendering is another one each time, and then the rows are never the same.

## The keys

Deed listens to no key, because the library of your components does it already and knows about dialogs and text fields. Give it the rows that have one:

```tsx
// src/Keys.tsx
import { useOffers } from "@priemskiyyy/deed-react";
import { useEffect, useEffectEvent } from "react";

export const Keys = () => {
  const offers = useOffers();

  const press = useEffectEvent((event: KeyboardEvent) => {
    const { target, key, ctrlKey, metaKey } = event;

    // A letter in a field is a letter.
    if (target instanceof HTMLInputElement) {
      return;
    }

    const pressed = `${ctrlKey || metaKey ? "Mod+" : ""}${key.toUpperCase()}`;
    const offer = offers.find(({ keys }) => keys === pressed);

    if (offer?.state === "ready") {
      event.preventDefault();
      offer.run().catch(console.error);
    }
  });

  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      press(event);
    };

    window.addEventListener("keydown", listen);

    return () => {
      window.removeEventListener("keydown", listen);
    };
  }, []);

  return null;
};
```

This one is small, and it does not know `Shift`, `G then I` or a dialog that is open. A library for shortcuts does. People can also [choose other keys](./actions.md#the-keys-that-somebody-chose).

## What is selected

```tsx
// src/Page.tsx
import { useDeed, useOn, useSelect } from "@priemskiyyy/deed-react";
import { useState, useSyncExternalStore } from "react";
import { Archive } from "src/Archive";
import { Keys } from "src/Keys";
import { library } from "src/library";
import { Menu } from "src/Menu";
import { Question } from "src/Question";

export const Page = () => {
  const deed = useDeed();
  const notes = useSyncExternalStore(library.subscribe, library.list);
  const [note, setNote] = useState<string | null>(null);

  // The key E and the row "Archive" are about this one.
  useSelect({ note });

  useOn(deed.do.notes.open, {
    run: ({ note }) => {
      setNote(note);
    },
    choices: () =>
      notes.map((id) => ({ id, title: `Open ${id}`, input: { note: id } })),
  });

  return (
    <>
      {notes.map((id) => (
        <Archive key={id} note={id} />
      ))}
      <Menu />
      <Keys />
      <Question />
    </>
  );
};
```

A selection fills what a button, a key or a row without a choice leaves out. A `null` selects nothing: what was selected before it still counts, and without any the row is `incomplete`. **It counts only for people.** Code and agents have to name the note, and an agent that forgot it hears which one is on the screen.

Of two that select the same field, **the one further down in the tree wins**, whenever each of them came: a dialog wins over the page that it is in, and over whatever stands before it. So a dialog that is always there can stand after the page and select its note once it is open. One that stands before the page loses to it. What is hidden, or waits for its data, selects nothing. Between a component and your own `deed.select()` the last one wins, so a dialog that opens later wins over what your code has selected. Later is when a component begins to select a field. One that was there already and only goes from one note to the next does not take it back from your code.

To know who stands where, components that select or do the same thing may render once more when a new one comes. Rows that only change places with each other are not noticed. Before anybody is asked, only the providers render, up to three times, so that whatever has to load something else is away by then. Whoever still goes away when it is asked, three times in a row, counts by when it came, and nobody is asked for its sake any more. That is so for whoever makes a new promise whenever it renders, which would otherwise load for ever. When something else comes later, everybody is asked, so it loads once more and shows its fallback. React warns about such a promise. When one component leaves and another one comes in the same step, whoever follows the Deed may hear of the first change before the second one. On a page that comes from the server, let a small component of its own select something, and not one that has a `Suspense` in its JSX: what still waits for its code there would show its fallback once more.

Two roots of React with the same Deed work, and nobody can say which one stands further down. When both select the same field, one of them is heard.

With two panes side by side, let only the one with the focus select something: `useSelect({ note: hasFocus ? note : null })`. In a long list let only one row do so too. When every row selects the same field, each of them tells all the others: 200 rows that come to 200 take a quarter of a second then, and three hundredths when only one selects (measured in jsdom).

## A component that does it

An action without a `run` is `absent` until a component does it with `useOn`, as `open` above. It can bring the rows as well, from data that it has read. Each of these rows has the whole input, so that none depends on what happens to be selected. "Assign to Ada" and "Assign to Bob" for one note come from the component that knows the note. When two do the same, the one further down in the tree wins, as with `useSelect`, and the other one does it again when that one leaves.

## The question

```tsx
// src/Question.tsx
import { useQuestion } from "@priemskiyyy/deed-react";

export const Question = () => {
  const question = useQuestion();

  if (question === null) {
    return null;
  }

  const { title, from, answer } = question;

  return (
    <dialog open>
      <p>{`${title}? Wanted by: ${from}`}</p>
      <button
        onClick={() => {
          answer(true);
        }}
      >
        Yes
      </button>
      <button
        onClick={() => {
          answer(false);
        }}
      >
        No
      </button>
    </dialog>
  );
};
```

Put it where it is always there. When the last component with `useQuestion` leaves, an open question is a no, and without one nobody can be asked. `question.input` has the type of `question.action`, so a `match` over the action can say which note it is about.

## Undo

```tsx
import { useUndo } from "@priemskiyyy/deed-react";

export const Undo = () => {
  const last = useUndo();

  if (last === null) {
    return null;
  }

  return <button onClick={last.undo}>{`Undo: ${last.title}`}</button>;
};
```

It is also about what an agent did.

## The file behind the samples

```ts
// src/library.ts
const listeners = new Set<() => void>();
let notes = ["1", "2"];

const change = (now: string[]) => {
  notes = now;

  for (const listener of listeners) {
    listener();
  }
};

export const library = {
  list: () => notes,
  has: (id: string) => notes.includes(id),
  archive: (id: string) => {
    change(notes.filter((note) => note !== id));
  },
  restore: (id: string) => {
    change([...notes, id].sort());
  },
  subscribe: (listener: () => void) => {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  },
};
```
