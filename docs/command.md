---
title: "The command"
description: "deed list, lock, attack, stress and mcp: the tests from a terminal, a lock for your CI, and your app for an agent on this machine."
---

# The command

```sh
pnpm add -D @priemskiyyy/deed-cli
```

`deed` needs a `deed.config.ts` beside your `package.json`, with the same `createApp` and the same options as [your tests](./testing.md):

```ts
// deed.config.ts
import { config } from "@priemskiyyy/deed-cli";
import { createApp } from "src/createApp";

export default config({
  create: createApp,
  inputs: { "notes.archive": [{ note: "1" }, { note: "2" }] },
  laws: { "at most two notes": ({ notes }) => notes.size <= 2 },
});
```

An action or an input that does not exist does not compile. Node reads the file as it is, with the `paths` of your `tsconfig.json`. For an app that needs more, such as JSX, bring a loader: `NODE_OPTIONS="--import tsx" npx deed list`.

| Command                                    | Does                                             |
| ------------------------------------------ | ------------------------------------------------ |
| `deed list`                                | Says what the app can do, and what agents read   |
| `deed lock [--check]`                      | Writes that down, or fails when it changed       |
| `deed attack`                              | Does each action once, and says what is not true |
| `deed stress [--lives] [--steps] [--seed]` | Lives random lives                               |
| `deed mcp [--trust read, ask or free]`     | Gives the app to an agent on this machine        |

Each takes `--json` for a program and `--config <file>` for another place. It ends with 0, with 1 when there is something to look at, and with 2 when it could not run.

## `deed list`

```text
action         kind    keys  title            what agents read
notes.list     read    -     -                Lists all notes that are not archived
notes.archive  change  E     Archive          Archives one note. It can be brought back.
notes.remove   final   -     Delete for good  Deletes one note for good
theme.set      change  -     Theme            -
```

`theme.set` has no `describe`, so no agent sees it.

## `deed lock`

```sh
deed lock          # writes deed.lock.json. Read it, and commit it
deed lock --check  # in your CI
```

```text
! "notes.remove" was "final", and is "change".
Read it, run `deed lock`, and commit deed.lock.json.
```

A line with `!` gives agents more than before. `can` is a function, so who may do what is not in the lock.

## `deed stress`

```text
Broken in life 34: The undo of "notes.archive" fails: Error: There is no note 2.
  call notes.archive {"note":"2"}
  another tab deletes a note
  undo notes.archive
Once more: deed stress --lives 1 --seed 34
```

`deed stress --lives 5000` is for a night, or for a job of its own.

## `deed mcp`

An agent on this machine can try your app before anybody has built a server. It is an MCP server over stdio, and most agents take something like this:

```json
{
  "mcpServers": {
    "notes": {
      "command": "node",
      "args": [
        "/your/app/node_modules/@priemskiyyy/deed-cli/dist/deed.js",
        "mcp",
        "--config",
        "/your/app/deed.config.ts"
      ]
    }
  }
}
```

It gets one new app from `create`, with your stand-ins and not your data. A person says yes to each change, in the client. What the agent did stands on stderr. It is for whoever writes the app. For people who use it, [make a server](./agents.md#on-a-server-with-mcp).

## The file behind the samples

```ts
// src/createApp.ts
import { action, Deed } from "@priemskiyyy/deed";
import { z } from "zod";

export const createApp = () => {
  const notes = new Set(["1", "2"]);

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
```
