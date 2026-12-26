---
title: "Testing"
description: "attack does every action once, stress lives random lives, and an outline says what agents may do since yesterday."
---

# Testing

`@priemskiyyy/deed/testing` works with every test runner, and in none at all. It needs one function of yours, which makes a new app each time:

```ts
// src/createApp.ts
import { action, Deed } from "@priemskiyyy/deed";
import { z } from "zod";

export const createApp = () => {
  const inbox = new Set(["1", "2"]);
  const archive = new Set<string>();
  const input = z.object({ note: z.string().describe("The id of a note") });

  const deed = new Deed({
    actions: {
      notes: {
        count: action({
          describe: "Counts the notes",
          kind: "read",
          output: z.object({ count: z.number() }),
          run: () => ({ count: inbox.size }),
        }),
        archive: action({
          title: () => "Archive",
          describe: "Archives one note. It can be brought back.",
          kind: "change",
          input,
          when: ({ note }) => inbox.has(note) || "It is not in the inbox",
          run: ({ note }) => {
            inbox.delete(note);
            archive.add(note);
          },
          undo: ({ note }) => {
            archive.delete(note);
            inbox.add(note);
          },
        }),
      },
    },
  });

  return {
    deed,
    inbox,
    archive,
    state: () => ({ inbox: [...inbox].sort(), archive: [...archive].sort() }),
  };
};
```

- **Stand-ins for whatever costs money.** Both really do what your actions say, hundreds of times.
- **`state` is everything that an action may change.** What is not in it can break and nobody sees it.
- **Give back more than that**, such as `inbox`, for the laws below.

## `attack`: every action, once

```ts
import { attack } from "@priemskiyyy/deed/testing";
import { expect, test } from "vitest";
import { createApp } from "src/createApp";

test("every action is what it says it is", async () => {
  const found = await attack(createApp, {
    inputs: { "notes.archive": [{ note: "1" }, { note: "2" }] },
  });

  expect(found).toEqual([]);
});
```

It does each action in a new app of its own, and says in words what is not true. Here an action says that it only reads, and an undo forgets half of it:

```ts
import { action, Deed } from "@priemskiyyy/deed";
import { attack } from "@priemskiyyy/deed/testing";
import { expect, test } from "vitest";
import { z } from "zod";

const createWrong = () => {
  const now = { count: 0, last: "" };

  const deed = new Deed({
    actions: {
      counter: {
        read: action({
          describe: "Says how many there are",
          kind: "read",
          output: z.object({ count: z.number() }),
          run: () => {
            now.last = "read";

            return { count: now.count };
          },
        }),
        add: action({
          title: () => "Add one",
          run: () => {
            now.count += 1;
            now.last = "add";
          },
          undo: () => {
            now.count -= 1;
          },
        }),
      },
    },
  });

  return { deed, state: () => now };
};

test("what it says", async () => {
  expect(await attack(createWrong)).toEqual([
    '"counter.read" says that it only reads, and it changes something.',
    'The undo of "counter.add" does not bring everything back.',
  ]);
});
```

It says more than that:

- **What was not tried**, because you gave no input for it. An action with `choices` is tried with its own rows.
- **What fails**, or does not fit its `output`.
- **What confuses people:** two actions with one title or one key, a title that breaks, a choice that does not fit its own action.
- **What an agent cannot use:** a description that says too little, a field without a word about it, something to be read that has no `output`, and an input with several shapes, which Claude and OpenAI refuse.

## `stress`: random lives

Most mistakes need two things at once. `stress` lives fifty lives of 25 steps, and in each of them people press, agents ask and give up, somebody says no, takes back and leaves:

```ts
import { stress } from "@priemskiyyy/deed/testing";
import { expect, test } from "vitest";
import { createApp } from "src/createApp";

test("no note is lost, whatever happens", async () => {
  const { broken, untouched } = await stress(createApp, {
    inputs: { "notes.archive": [{ note: "1" }, { note: "2" }] },
    laws: {
      "every note is somewhere, once": ({ inbox, archive }) =>
        inbox.size + archive.size === 2,
    },
    moves: {
      "another tab archives a note": ({ inbox, archive }) => {
        inbox.delete("2");
        archive.add("2");
      },
    },
  });

  expect(broken).toBe(null);
  expect(untouched).toEqual([]);
});
```

| Option           | Says                                                                                            |
| ---------------- | ----------------------------------------------------------------------------------------------- |
| `inputs`         | What to try each action with, one or some                                                       |
| `laws`           | What has to be true whenever nothing runs. A text instead of `true` says what is wrong          |
| `moves`          | What else happens to your app: the network goes, a right is lost, another tab changes something |
| `mayFail`        | Which errors are fine, such as a request after a move took the network away                     |
| `lives`, `steps` | How much of it. `lives: 2000` is for the night                                                  |
| `seed`           | The same number gives the same lives                                                            |
| `patience`       | Milliseconds after which something that still runs has no end                                   |

Without laws of yours it looks for whatever fails, has no end, only says that it reads, does not come back with its undo, or does not fit its output.

`broken` has the law, the shortest `story` that still breaks it, and the `seed` to see it once more. A story has these words:

| Words                                                                                        | Mean                                                                       |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `press notes.archive`                                                                        | A row of the menu, about what is selected                                  |
| `call notes.archive {"note":"1"}`                                                            | A button, or your code                                                     |
| `an agent calls ...`, `the agent gives up`                                                   | An agent that has to ask for each change, and does not wait for the answer |
| `say yes to ...`, `say no to ...`                                                            | A person answers the open question                                         |
| `try ...`                                                                                    | An action from its begin to its end and back, while nothing else happens   |
| `select ...`, `unselect the first`                                                           | Something is chosen on the screen, and no longer                           |
| `undo notes.archive`                                                                         | The last thing is taken back                                               |
| `somebody else is here`                                                                      | `deed.reset()`                                                             |
| `wait`                                                                                       | What runs gets a little time                                               |
| Everything else                                                                              | A move of yours                                                            |
| **Look at `untouched` too.** What was never done was not tested, and it wants better inputs. |

## `outline`: what agents may do since yesterday

One word in a review is easy to miss: `final` becomes `change`, and an agent deletes without asking. `outline` writes everything down that an app can do, and `compareOutlines` says what is new:

```ts
import { action, Deed } from "@priemskiyyy/deed";
import type { Kind } from "@priemskiyyy/deed";
import { compareOutlines, outline } from "@priemskiyyy/deed/testing";
import { expect, test } from "vitest";

const create = (kind: Kind) =>
  new Deed({
    actions: {
      notes: {
        remove: action({ describe: "Deletes all", kind, run: () => {} }),
      },
    },
  });

test("what gives an agent more is marked", () => {
  const yesterday = outline(create("final"));
  const today = outline(create("change"));

  expect(compareOutlines(yesterday, today)).toEqual([
    { weight: "more", what: '"notes.remove" was "final", and is "change".' },
  ]);
});
```

[`deed lock`](./command.md#deed-lock) keeps it in a file, and your CI looks at it.

## In your own tests

A Deed needs no screen, so a test can press, look and take back like anybody else:

```ts
import { expect, test } from "vitest";
import { createApp } from "src/createApp";

test("an archived note comes back", async () => {
  const { deed, inbox } = createApp();
  const { archive } = deed.do.notes;

  expect(archive.look({ note: "1" }).state).toBe("ready");
  await archive.press({ note: "1" });
  expect(archive.look({ note: "1" })).toMatchObject({
    state: "unfit",
    why: "It is not in the inbox",
  });

  await deed.undo();
  expect(inbox.has("1")).toBe(true);
});
```

## With a component

Each test gets an app of its own, and the provider hands it to every hook. So a component that calls `useDeed` needs nothing else. The samples use `jsdom` and `@testing-library/react`:

```ts
// src/deed.ts
import type {} from "@priemskiyyy/deed-react";
import { createApp } from "src/createApp";

export const { deed } = createApp();

declare module "@priemskiyyy/deed-react" {
  interface Register {
    deed: typeof deed;
  }
}
```

```tsx
// src/Archive.tsx
import { useAction, useDeed } from "@priemskiyyy/deed-react";

export const Archive = ({ note }: { note: string }) => {
  const deed = useDeed();
  const { archive } = deed.do.notes;
  const { title, state, run } = useAction(archive, { note });

  return (
    <button disabled={state !== "ready"} onClick={run}>
      {title}
    </button>
  );
};
```

```tsx
// @vitest-environment jsdom
import { DeedProvider } from "@priemskiyyy/deed-react";
import { act, render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { Archive } from "src/Archive";
import { createApp } from "src/createApp";

test("a note is archived once", async () => {
  const { deed, archive } = createApp();

  render(
    <DeedProvider deed={deed}>
      <Archive note="1" />
    </DeedProvider>,
  );

  const button = screen.getByRole<HTMLButtonElement>("button");

  // A run ends a moment later, and React has to hear of it.
  await act(async () => {
    button.click();
  });

  expect(archive.has("1")).toBe(true);
  expect(button.disabled).toBe(true);
});
```

`DeedProvider` takes only a Deed with the list that you registered. For another one, make it with the same `createApp`.
