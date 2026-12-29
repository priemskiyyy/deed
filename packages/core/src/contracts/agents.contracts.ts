// Typechecked, never run: what agents get.
import { action } from "src/action";
import { mcp } from "src/agents/mcp";
import { tools } from "src/agents/tools";
import { webmcp } from "src/agents/webmcp";
import { Deed } from "src/Deed";
import type { Json } from "src/types/agents/Json";
import type { Said } from "src/types/agents/Said";
import { match } from "ts-pattern";
import { expectTypeOf } from "vitest";
import { z } from "zod";

const deed = new Deed({
  who: () => "ada",
  actions: {
    notes: {
      archive: action({
        describe: "Archives one note",
        kind: "change",
        input: z.object({ note: z.string() }),
        can: (who: string) => who === "ada" || "no",
        run: () => {},
      }),
    },
  },
});

// ---- What is right.

const [tool] = tools(deed, { trust: "read", from: "assistant" });

if (tool === undefined) {
  throw new Error("There is one.");
}

const answer = await tool.run({ note: "1" });

expectTypeOf(answer).toEqualTypeOf<Said>();

match(answer)
  .with({ status: "done" }, ({ result }) => {
    expectTypeOf(result).toEqualTypeOf<Json | undefined>();
  })
  .with({ status: "invalid" }, ({ issues, selected }) => {
    expectTypeOf(issues).toEqualTypeOf<string[]>();
    expectTypeOf(selected).toEqualTypeOf<
      { [name: string]: Json } | undefined
    >();
  })
  .with(
    { status: "denied" },
    { status: "unfit" },
    { status: "unclear" },
    { status: "refused" },
    ({ why }) => {
      expectTypeOf(why).toEqualTypeOf<string>();
    },
  )
  .with(
    { status: "absent" },
    { status: "failed" },
    { status: "unknown" },
    () => {},
  )
  .exhaustive();

const server = mcp(deed.for("bob"), { trust: "free" });

server.list();
expectTypeOf(
  (await server.call("notes_archive", { note: "1" })).structuredContent,
).toEqualTypeOf<Said>();

const agents = webmcp(deed);

agents.start();
agents.dispose();

// ---- What is wrong does not compile.

// @ts-expect-error no such trust
tools(deed, { trust: "all" });

// @ts-expect-error `mcp` says by itself who it is
mcp(deed, { from: "me" });

// @ts-expect-error a person of another kind
deed.for(5);

// @ts-expect-error a browser that cannot take a tool
webmcp(deed, { context: {} });
