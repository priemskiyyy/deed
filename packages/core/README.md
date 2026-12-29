# @priemskiyyy/deed

**One list of everything your app can do.** The menu, the keys, the buttons, your code and AI agents all read it from there. It depends on nothing, and touches neither `window` nor `document`.

> This is the first version. [What was checked, and what nobody has seen yet](https://github.com/priemskiyyy/deed/blob/main/docs/verification.md).

```ts
import { action, Deed } from "@priemskiyyy/deed";
import { z } from "zod";

const notes = new Set(["1", "2"]);

const deed = new Deed({
  actions: {
    notes: {
      archive: action({
        title: () => "Archive",
        describe: "Archives one note. It can be brought back.",
        kind: "change",
        input: z.object({ note: z.string().describe("The id of a note") }),
        when: ({ note }) => notes.has(note) || "It is archived already",
        run: ({ note }) => notes.delete(note),
        undo: ({ note }) => notes.add(note),
      }),
    },
  },
});

const outcome = await deed.do.notes.archive({ note: "1" });

if (outcome.status === "done") {
  await outcome.undo?.();
}
```

| Entry                       | Has                                                 |
| --------------------------- | --------------------------------------------------- |
| `@priemskiyyy/deed`         | `Deed`, `action` and `DeedError`                    |
| `@priemskiyyy/deed/agents`  | `webmcp`, `mcp` and `tools`                         |
| `@priemskiyyy/deed/testing` | `attack`, `stress`, `outline` and `compareOutlines` |

It needs a schema library with Standard Schema and Standard JSON Schema, such as Zod 4, Valibot, ArkType or Effect. A rule may answer with a decision of `@priemskiyyy/grant`, or of anything else with a `status` of `yes`, `no` or `unknown`. [The documentation](https://github.com/priemskiyyy/deed#readme) has the rest.

For coding agents there is a [skill](skills/add-a-feature/SKILL.md) in this package.
