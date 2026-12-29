# Deed

**One list of everything your app can do.** You write an action once. The menu, the keys, the buttons, your own code and AI agents all read it from there, with the same rights, the same words and the same undo.

> This is the first version. Everything on this page compiles and is tested, in Chrome with its own WebMCP, in Firefox and WebKit, and with the official MCP and AI SDKs. It ran on one iPhone and one Android phone. **No real model and no Safari had a part in it.** [What was checked, and what was not](docs/verification.md).

```sh
pnpm add @priemskiyyy/deed @priemskiyyy/deed-react zod
pnpm add -D @priemskiyyy/deed-cli
```

Any schema library that speaks [Standard Schema](https://standardschema.dev) and Standard JSON Schema will do. Tested are Zod, Valibot, ArkType and Effect.

## Say what your app can do

```ts
// src/deed.ts
import { action, Deed } from "@priemskiyyy/deed";
import type {} from "@priemskiyyy/deed-react";
import { z } from "zod";
import { api } from "src/api";
import { session } from "src/session";
import type { User } from "src/session";

const note = z.object({ note: z.string().describe("The id of a note") });

export const deed = new Deed({
  who: () => session.user(),
  watch: [session, api],
  actions: {
    notes: {
      archive: action({
        title: () => "Archive",
        keys: "E",
        describe: "Archives one note. It can be brought back.",
        kind: "change",
        input: note,
        can: (user: User) => user.isOwner || "Only the owner can do this",
        when: ({ note }) => api.has(note) || "It is archived already",
        run: ({ note }) => api.archive(note),
        undo: ({ note }) => api.restore(note),
      }),
      find: action({ title: () => "Find a note", keys: "Mod+F" }),
    },
  },
});

declare module "@priemskiyyy/deed-react" {
  interface Register {
    deed: typeof deed;
  }
}
```

`find` has no `run`. A component does it while it is on the screen.

## Read it everywhere

```tsx
// src/NoteRow.tsx
import { useAction, useDeed } from "@priemskiyyy/deed-react";

export const NoteRow = ({ note }: { note: string }) => {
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

The menu and the list of shortcuts are the same rows:

```tsx
import { useOffers } from "@priemskiyyy/deed-react";

export const Menu = () => {
  const offers = useOffers();

  return offers.map(({ id, title, keys, state, run }) => (
    <button key={id} disabled={state !== "ready"} onClick={run}>
      {title} {keys}
    </button>
  ));
};
```

And your own code gets one answer, which never throws. An answer that nobody handles does not compile:

```ts
import { match } from "ts-pattern";
import { deed } from "src/deed";

export const archive = async (note: string) =>
  match(await deed.do.notes.archive({ note }))
    .with({ status: "done" }, () => "Archived")
    .with(
      { status: "denied" },
      { status: "unfit" },
      { status: "unclear" },
      ({ why }) => why,
    )
    .with({ status: "refused" }, { status: "absent" }, () => null)
    .with({ status: "invalid" }, ({ issues }) => issues.join(", "))
    .with({ status: "failed" }, () => "That went wrong. Try it again.")
    .exhaustive();
```

## The rights

`can` and `when` answer `true`, or why not. They may also hand on what [grant](https://github.com/priemskiyyy/grant) decided, such as `rights.ticket.close(ticket)`. The menu, the key, the button and agents follow it, and while nobody knows the rights yet, nothing runs and nobody hears a no. [From the rule to the server](docs/rights.md).

## Let agents in

```ts
import { webmcp } from "@priemskiyyy/deed/agents";
import { deed } from "src/deed";

// The agents in the browser. Without WebMCP nothing happens.
webmcp(deed, { trust: "ask" }).start();
```

An agent sees only what you described, and only what this person may do. It hears why not, and never what broke. A person says yes to each change, and always to whatever cannot be taken back. [On a server](docs/agents.md#on-a-server-with-mcp) it is `mcp(deed.for(user))`, and [for the AI SDK](docs/agents.md#with-the-ai-sdk) it is `tools(deed)`.

## Find what is wrong with it

```ts
import { attack, stress } from "@priemskiyyy/deed/testing";
import { expect, test } from "vitest";
import { createApp } from "src/createApp";

const inputs = { "notes.archive": [{ note: "1" }, { note: "2" }] };

test("every action is what it says it is", async () => {
  expect(await attack(createApp, { inputs })).toEqual([]);
});

test("nothing is lost, whatever happens", async () => {
  const { broken } = await stress(createApp, { inputs });

  expect(broken).toBe(null);
});
```

`attack` does each action once and holds it to its words: what reads changes nothing, what has an undo comes back. `stress` lives random lives, with people who press, agents who ask and give up, and all of it at once. It gives you the shortest story that still breaks. This one is from [`examples/notes`](examples/notes), before it said that an undo may come too late:

```text
Broken in life 34: The undo of "notes.archive" fails: Error: There is no note 2.
  call notes.archive {"note":"2"}
  another tab deletes a note
  undo notes.archive
Once more: deed stress --lives 1 --seed 34
```

The [`deed` command](docs/command.md) does the same from a terminal, and `deed lock --check` fails in your CI when agents may do more than yesterday.

## What it takes care of

- **Rights are asked each time it runs,** and again after a person took a while to answer.
- **Pressed twice, it is still one,** for the same thing.
- **An agent never does more than you said,** and hears only what `output` names.
- **What can be taken back, can be taken back once,** also what an agent did.
- **Of a hundred rows, only those render that say something else.**

## What it is not

It listens to no key, and it draws no menu and no dialog. Your components do that, and [React](docs/react.md) has the few lines. It has no rights of its own either: your server still has to check everything.

## Packages

| Package                                     | What it is                                                                                       |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| [`@priemskiyyy/deed`](packages/core)        | The list. It depends on nothing. `/agents` has WebMCP, MCP and plain tools, `/testing` the tests |
| [`@priemskiyyy/deed-react`](packages/react) | The provider and the hooks                                                                       |
| [`@priemskiyyy/deed-cli`](packages/cli)     | `deed list`, `lock`, `attack`, `stress` and `mcp`                                                |

## Read on

[Getting started](docs/getting-started.md), [actions](docs/actions.md), [React](docs/react.md), [agents](docs/agents.md), [testing](docs/testing.md), [the command](docs/command.md), [a phone](docs/phone.md).

Two apps show it: [on a phone](examples/expo) and [without a screen](examples/notes). [CONTRIBUTING.md](CONTRIBUTING.md) says how the repository works.

## The rest of the samples

`src/api.ts`, `src/session.ts` and `src/createApp.ts` are files of your own app. Here they are as small as they can be:

```ts
// src/api.ts
const notes = new Set(["1", "2"]);
const listeners = new Set<() => void>();

const tell = () => {
  for (const listener of listeners) {
    listener();
  }
};

export const api = {
  has: (note: string) => notes.has(note),
  archive: (note: string) => {
    notes.delete(note);
    tell();
  },
  restore: (note: string) => {
    notes.add(note);
    tell();
  },
  subscribe: (listener: () => void) => {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  },
};
```

```ts
// src/session.ts
export type User = { id: string; isOwner: boolean };

const ada: User = { id: "ada", isOwner: true };

export const session = {
  user: () => ada,
  subscribe: () => () => {},
};
```

```ts
// src/createApp.ts
import { action, Deed } from "@priemskiyyy/deed";
import { z } from "zod";

/** A new app each time, with stand-ins for whatever costs money. */
export const createApp = () => {
  const notes = new Set(["1", "2"]);

  const deed = new Deed({
    actions: {
      notes: {
        archive: action({
          title: () => "Archive",
          input: z.object({ note: z.string() }),
          when: ({ note }) => notes.has(note) || "It is archived already",
          run: ({ note }) => {
            notes.delete(note);
          },
          undo: ({ note }) => {
            notes.add(note);
          },
        }),
      },
    },
  });

  return { deed, state: () => notes };
};
```
