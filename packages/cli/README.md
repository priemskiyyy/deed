# @priemskiyyy/deed-cli

The `deed` command of [Deed](https://github.com/priemskiyyy/deed): what your app can do, whether agents may do more than yesterday, and random lives that look for what breaks.

> This is the first version. [What was checked, and what nobody has seen yet](https://github.com/priemskiyyy/deed/blob/main/docs/verification.md).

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

  return { deed, state: () => notes };
};
```

```ts
// deed.config.ts
import { config } from "@priemskiyyy/deed-cli";
import { createApp } from "src/createApp";

export default config({
  create: createApp,
  inputs: { "notes.archive": [{ note: "1" }, { note: "2" }] },
});
```

```sh
npx deed list          # what the app can do
npx deed lock          # writes deed.lock.json
npx deed lock --check  # in your CI
npx deed attack        # each action once
npx deed stress        # random lives
npx deed mcp           # the app for an agent on this machine
```

[Everything about it](https://github.com/priemskiyyy/deed/blob/main/docs/command.md).
