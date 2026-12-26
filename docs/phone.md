---
title: "A phone"
description: "Links and quick actions run an action by its name, with the same rights and the same question."
---

# A phone

The core and the hooks work in React Native as they are. What is new on a phone comes from outside the app: a link, or a quick action under its icon. Both know only a name, and that is what `deed.run` is for.

::: warning Nobody has run it on a phone yet
[The example](https://github.com/priemskiyyy/deed/tree/main/examples/expo) passes its tests with the renderer of React Native, and Metro and Hermes build it for iOS and Android. No phone and no simulator had a part in it.
:::

```ts
import * as Linking from "expo-linking";
import * as QuickActions from "expo-quick-actions";
import { useEffect } from "react";
import { deed } from "src/deed";

const openLink = async (link: string | null) => {
  if (link === null) {
    return;
  }

  // deednotes://run/notes.open?note=2
  const { hostname, pathname, searchParams } = new URL(link);

  if (hostname === "run") {
    await deed.run(pathname.slice(1), Object.fromEntries(searchParams), {
      from: "link",
      // Anybody can send a link.
      isAsked: true,
    });
  }
};

const press = ({ id, params }: QuickActions.Action) =>
  deed.run(id, params ?? {}, { from: "quick action" });

/** Call it last, in a component that is always there. */
export const useOutside = () => {
  useEffect(() => {
    const links = Linking.addEventListener("url", ({ url }) => {
      openLink(url).catch(console.error);
    });

    const presses = QuickActions.addListener((action) => {
      press(action).catch(console.error);
    });

    // What started the app.
    Linking.getInitialURL().then(openLink).catch(console.error);

    if (QuickActions.initial !== undefined) {
      press(QuickActions.initial).catch(console.error);
    }

    return () => {
      links.remove();
      presses.remove();
    };
  }, []);
};
```

- **`isAsked: true` for a link.** Anybody can send one, so a person says yes before it changes something.
- **`kind: "read"` for what only shows something.** Without a `kind` an action is a change, and a link that opens a note would ask first.
- **Whoever draws the question comes before whoever listens.** A quick action that starts the app is there at once. When nobody can be asked yet, the answer is no. In a tree, a sibling above is ready before the one below.
- **The input of a link is text.** Where a number is wanted, `z.coerce.number()` makes one.
- **`deed.run` answers `unknown`** for a name that does not exist, such as in a link from an older version.

## Siri and App Intents

Not yet. `expo-app-intents` is young, and nothing here was tried with it. An intent would call `deed.run` as well.

## The file behind the sample

```ts
// src/deed.ts
import { action, Deed } from "@priemskiyyy/deed";
import { z } from "zod";

export const deed = new Deed({
  actions: {
    notes: {
      open: action({
        title: () => "Open",
        kind: "read",
        input: z.object({ note: z.string() }),
      }),
    },
  },
});
```
