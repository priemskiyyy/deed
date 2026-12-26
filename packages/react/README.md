# @priemskiyyy/deed-react

The provider and the hooks of [Deed](https://github.com/priemskiyyy/deed). They draw nothing, and need React 19.

> This is the first version. [What was checked, and what nobody has seen yet](https://github.com/priemskiyyy/deed/blob/main/docs/verification.md).

```tsx
import { action, Deed } from "@priemskiyyy/deed";
import { DeedProvider, useAction, useDeed } from "@priemskiyyy/deed-react";
import { z } from "zod";

const deed = new Deed({
  actions: {
    notes: {
      archive: action({
        title: () => "Archive",
        input: z.object({ note: z.string() }),
        run: ({ note }) => fetch(`/notes/${note}`, { method: "DELETE" }),
      }),
    },
  },
});

declare module "@priemskiyyy/deed-react" {
  interface Register {
    deed: typeof deed;
  }
}

const Archive = ({ note }: { note: string }) => {
  const deed = useDeed();
  const { archive } = deed.do.notes;
  const { title, state, run } = useAction(archive, { note });

  return (
    <button disabled={state !== "ready"} onClick={run}>
      {title}
    </button>
  );
};

export const App = () => (
  <DeedProvider deed={deed}>
    <Archive note="1" />
  </DeedProvider>
);
```

`useOffers` gives the menu and the keys, `useSelect` says what they are about, `useOn` lets a component do something, `useQuestion` asks a person, and `useUndo` takes back. [All of them, with samples](https://github.com/priemskiyyy/deed/blob/main/docs/react.md).
