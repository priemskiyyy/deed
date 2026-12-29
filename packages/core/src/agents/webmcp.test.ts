import { action } from "src/action";
import { joinSignals } from "src/agents/joinSignals";
import { mcp } from "src/agents/mcp";
import { tools } from "src/agents/tools";
import { webmcp } from "src/agents/webmcp";
import { Deed } from "src/Deed";
import { createNotes, sleep } from "src/Deed.fixture";
import { createTickets } from "src/Deed.grant.fixture";
import type { ModelContext } from "src/types/agents/ModelContext";
import { afterEach, describe, expect, test, vi } from "vitest";
import { z } from "zod";

type Shown = {
  name: string;
  execute: (
    input: unknown,
    options?: { signal?: AbortSignal },
  ) => Promise<unknown>;
};

const isShown = (tool: object): tool is Shown => "execute" in tool;

/** A browser that keeps what it is told, and refuses some names. */
const createBrowser = () => {
  const open = new Map<string, Shown>();
  const refused = new Set<string>();
  let calls = 0;

  const context: ModelContext = {
    registerTool: async (tool, { signal }) => {
      calls += 1;

      if (!isShown(tool) || refused.has(tool.name)) {
        throw new Error("no");
      }

      open.set(tool.name, tool);
      signal.addEventListener("abort", () => open.delete(tool.name));
    },
  };

  return { context, open, refused, countCalls: () => calls };
};

afterEach(() => {
  Reflect.deleteProperty(globalThis, "document");
});

test("the browser hears only what came or went, and a name it refuses is tried again", async () => {
  const { deed, now, errors } = createNotes();
  const { context, open, refused, countCalls } = createBrowser();
  const agents = webmcp(deed, { context, trust: "free" });

  refused.add("notes_list");
  agents.start();
  agents.start();
  await sleep();

  expect(Array.from(open.keys())).toEqual(["notes_archive", "notes_remove"]);
  expect([countCalls(), errors]).toEqual([3, ["Error: no"]]);

  refused.clear();
  deed.refresh();
  deed.select({ note: "1" });
  await sleep();

  expect([open.size, countCalls()]).toEqual([3, 4]);

  now.user = { id: "bob", isOwner: false };
  deed.refresh();

  expect(Array.from(open.keys())).toEqual(["notes_remove", "notes_list"]);

  now.user = { id: "ada", isOwner: true };
  deed.refresh();

  expect(await open.get("notes_archive")?.execute({ note: "1" }, {})).toEqual({
    status: "done",
  });

  agents.dispose();

  expect(open.size).toBe(0);

  deed.refresh();

  expect(open.size).toBe(0);
});

test("when it ends because of what changed, no tool comes back", () => {
  const { deed } = createNotes();
  const { context, open } = createBrowser();
  const agents = webmcp(deed, { context, trust: "free" });

  const stop = deed.subscribe(() => {
    agents.dispose();
  });

  agents.start();

  expect(open.size).toBe(3);

  deed.refresh();

  expect(open.size).toBe(0);

  stop();
});

test("a tool that somebody kept answers that nobody is there", async () => {
  const { deed } = createNotes();
  const { context, open } = createBrowser();
  const agents = webmcp(deed, { context, trust: "free" });

  agents.start();

  const kept = open.get("notes_archive");

  agents.dispose();

  expect(await kept?.execute({ note: "1" })).toEqual({ status: "absent" });
});

test("the end of it takes its question, and what still runs", async () => {
  const { context, open } = createBrowser();
  let isAborted = false;

  const deed = new Deed({
    actions: {
      a: {
        remove: action({
          describe: "Deletes one thing for good",
          kind: "final",
          run: () => {},
        }),
        wait: action({
          describe: "Waits for a while",
          kind: "read",
          run: (_, { signal }) =>
            new Promise<void>((resolve) => {
              signal.addEventListener("abort", () => {
                isAborted = true;
                resolve();
              });
            }),
        }),
      },
    },
  });

  deed.draw();

  const agents = webmcp(deed, { context });

  agents.start();

  const all = Promise.all([
    open.get("a_remove")?.execute({}),
    open.get("a_wait")?.execute({}),
  ]);

  await sleep();

  expect(deed.question()).toMatchObject({ from: "webmcp" });

  agents.dispose();

  expect(deed.question()).toBe(null);
  expect(isAborted).toBe(true);
  expect(await all).toMatchObject([{ status: "refused" }, { status: "done" }]);
});

test("an agent that gives up", async () => {
  const { deed } = createNotes();
  const { context, open } = createBrowser();
  const agents = webmcp(deed, { context });
  const ending = new AbortController();

  deed.draw();
  agents.start();

  const asked = open
    .get("notes_remove")
    ?.execute({ note: "1" }, { signal: ending.signal });

  await sleep();
  ending.abort();

  expect(await asked).toMatchObject({ status: "refused" });
  expect(
    await open
      .get("notes_remove")
      ?.execute({ note: "1" }, { signal: ending.signal }),
  ).toMatchObject({ status: "refused" });

  agents.dispose();
});

test("a browser that throws at once is told to the app, and not to the page", () => {
  const { deed, errors } = createNotes();

  const agents = webmcp(deed, {
    trust: "read",
    context: {
      registerTool: () => {
        throw new Error("old browser");
      },
    },
  });

  agents.start();
  agents.dispose();

  expect(errors).toEqual(["Error: old browser"]);
});

test("without WebMCP nothing happens, and with it it is found", () => {
  const { deed, errors } = createNotes();
  const { context, open } = createBrowser();

  webmcp(deed).start();
  Object.assign(globalThis, { document: {} });
  webmcp(deed).start();
  // A browser with an older draft of it.
  Object.assign(globalThis, { document: { modelContext: {} } });
  webmcp(deed).start();
  Object.assign(globalThis, { document: { modelContext: context } });
  webmcp(deed).start();

  expect(open.size).toBe(3);
  expect(errors).toEqual([]);
});

test("a no that comes late does not touch the tool that was shown since", async () => {
  const { deed } = createNotes();
  const refuse: ((error: Error) => void)[] = [];
  let count = 0;

  const agents = webmcp(deed, {
    trust: "read",
    context: {
      registerTool: () => {
        count += 1;

        return new Promise<void>((_, reject) => {
          refuse.push(reject);
        });
      },
    },
  });

  agents.start();
  agents.dispose();
  agents.start();
  expect(count).toBe(2);

  refuse[0]?.(new Error("too late"));
  await sleep();
  deed.refresh();

  expect(count).toBe(2);
  agents.dispose();
});

test("without a word about trust a person is asked, and the words of others are marked", async () => {
  const { deed, did } = createNotes({ confirm: () => false });
  const { context, open } = createBrowser();
  const agents = webmcp(deed, { context });

  agents.start();

  expect(await open.get("notes_archive")?.execute({ note: "1" })).toMatchObject(
    { status: "refused" },
  );
  expect(did).toEqual([]);

  expect(open.get("notes_list")).toMatchObject({
    outputSchema: { properties: { result: { type: "object" } } },
    annotations: { readOnlyHint: true, untrustedContentHint: true },
  });
  expect(open.get("notes_archive")).toMatchObject({
    title: "Archive",
    annotations: { readOnlyHint: false, untrustedContentHint: false },
  });
  agents.dispose();
});

test("no tool comes back when it ends while it reads the list, or while it shows one", async () => {
  const { context, open } = createBrowser();
  const now = { isBroken: false, isEnding: false };

  const deed = new Deed({
    onError: () => {
      agents.dispose();
    },
    actions: {
      a: {
        a: action({
          title: () => {
            if (now.isBroken) {
              throw new Error("boom");
            }

            return "A";
          },
          describe: "Does one thing",
          kind: "read",
          run: () => {},
        }),
        b: action({
          describe: "Does another thing",
          kind: "read",
          run: () => {},
        }),
      },
    },
  });

  const agents = webmcp(deed, {
    context: {
      registerTool: (tool, options) => {
        const answer = context.registerTool(tool, options);

        if (now.isEnding) {
          now.isEnding = false;
          agents.dispose();
        }

        return answer;
      },
    },
  });

  agents.start();
  expect(open.size).toBe(2);

  // Some browser may still have it in its hands.
  const old = open.get("a_a");

  now.isBroken = true;
  deed.refresh();
  expect(open.size).toBe(0);
  expect(await old?.execute({})).toEqual({ status: "absent" });

  now.isBroken = false;
  now.isEnding = true;
  agents.start();
  expect(open.size).toBe(0);
});

test("a change while it reads the list shows what is true then, and not what was", async () => {
  const { context, open } = createBrowser();
  const now = { isOwner: true, isChanging: false };

  const deed = new Deed({
    who: () => now,
    actions: {
      a: {
        a: action({
          describe: "Only for the owner",
          kind: "read",
          can: ({ isOwner }: { isOwner: boolean }) =>
            isOwner || "Only the owner",
          run: () => {},
        }),
        b: action({
          title: () => {
            if (now.isChanging) {
              now.isChanging = false;
              now.isOwner = !now.isOwner;
              deed.refresh();
            }

            return "B";
          },
          describe: "For everybody",
          kind: "read",
          run: () => {},
        }),
      },
    },
  });

  const agents = webmcp(deed, { context });

  agents.start();
  expect(Array.from(open.keys())).toEqual(["a_a", "a_b"]);

  now.isChanging = true;
  deed.refresh();
  expect(Array.from(open.keys())).toEqual(["a_b"]);

  now.isChanging = true;
  deed.refresh();
  expect(Array.from(open.keys())).toEqual(["a_b", "a_a"]);

  agents.dispose();
});

test("a call that is over hears no longer whether somebody gives up", () => {
  const asked = new AbortController();
  const { signal, stop } = joinSignals([asked.signal, undefined]);

  stop();
  asked.abort();

  expect(signal.aborted).toBe(false);
});

test("a tool comes by itself once somebody knows the rights, and goes when nobody does", async () => {
  const { deed, know, forget } = createTickets();
  const { context, open } = createBrowser();
  const agents = webmcp(deed, { context });
  const list = () => Array.from(open.keys());

  agents.start();
  await sleep();
  expect(list()).toEqual([]);

  await know("agent");
  await sleep();
  expect(list()).toEqual(["tickets_close"]);

  forget();
  expect(list()).toEqual([]);

  agents.dispose();
});

// `can` decides whether an agent sees a tool, and `when` whether a call goes through.
describe.each([
  { has: "no input", input: undefined },
  {
    has: "an optional input",
    input: z.object({ ticket: z.string().optional() }),
  },
  { has: "a required input", input: z.object({ ticket: z.string() }) },
])("an action with $has", ({ input }) => {
  test.each([
    { rule: "can", before: [] },
    { rule: "when", before: ["a_b"] },
  ])("`$rule` does not know yet", async ({ rule, before }) => {
    const { context, open } = createBrowser();
    const listeners = new Set<() => void>();
    const heard: string[][] = [];
    const run = vi.fn();
    const confirm = vi.fn(() => true);
    let status: "unknown" | "yes" = "unknown";

    const deed = new Deed({
      watch: [
        {
          subscribe: (listener) => {
            listeners.add(listener);

            return () => listeners.delete(listener);
          },
        },
      ],
      explain: () => "One moment",
      confirm,
      actions: {
        a: {
          b: action({
            title: () => "b",
            describe: "Does it",
            kind: "final",
            input,
            [rule]: () => ({ status }),
            run,
          }),
        },
      },
    });

    const server = mcp(deed);
    const agents = webmcp(deed, { context });

    // The AI SDK gets `tools`.
    const list = () => [
      tools(deed).map(({ name }) => name),
      server.list().map(({ name }) => name),
      Array.from(open.keys()),
    ];

    const call = async () =>
      (await server.call("a_b", { ticket: "1" })).structuredContent;

    agents.start();
    deed.subscribe(() => {
      heard.push(tools(deed).map(({ name }) => name));
    });
    await sleep();

    expect(list()).toEqual([before, before, before]);
    expect(await call()).toEqual({ status: "unclear", why: "One moment" });
    expect([run, confirm].map(({ mock }) => mock.calls.length)).toEqual([0, 0]);

    heard.length = 0;
    status = "yes";

    for (const listener of listeners) {
      listener();
    }

    await sleep();

    expect(heard).toEqual([["a_b"]]);
    expect(list()).toEqual([["a_b"], ["a_b"], ["a_b"]]);
    expect(await call()).toEqual({ status: "done" });
    expect(run).toHaveBeenCalledOnce();

    agents.dispose();
  });
});
