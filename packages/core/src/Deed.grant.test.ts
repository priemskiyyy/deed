import { action } from "src/action";
import { mcp } from "src/agents/mcp";
import { tools } from "src/agents/tools";
import { Deed } from "src/Deed";
import { createTickets } from "src/Deed.grant.fixture";
import type { Actions } from "src/types/Actions";
import type { May } from "src/types/May";
import { describe, expect, test, vi } from "vitest";

const free = { trust: "free" } satisfies Parameters<typeof mcp>[1];

describe("nobody knows yet", () => {
  test("nothing runs, and nobody is asked", async () => {
    const { deed, did } = createTickets();
    const { close } = deed.do.tickets;
    const unclear = { status: "unclear", why: "One moment" };

    deed.draw();

    expect(close.look({ ticket: "1" })).toMatchObject({
      state: "unclear",
      why: "One moment",
    });
    expect(await close({ ticket: "1" })).toEqual(unclear);
    expect(await close.press({ ticket: "1" })).toEqual(unclear);
    expect(await deed.offers()[0]?.run()).toEqual(unclear);
    expect(deed.question()).toBe(null);
    expect(did).toEqual([]);
  });

  test("a row and a tool are there as soon as it is known, and only for whom it is", async () => {
    const { deed, know, forget } = createTickets();
    const states: (string | undefined)[] = [];

    deed.select({ ticket: "1" });
    deed.subscribe(() => {
      states.push(deed.offers()[0]?.state);
    });

    expect(tools(deed)).toEqual([]);

    await know("agent");

    expect(deed.offers()).toMatchObject([{ state: "ready", why: null }]);
    expect(tools(deed)).toMatchObject([{ name: "tickets_close" }]);

    forget();

    expect(deed.offers()).toMatchObject([{ state: "unclear" }]);
    expect(tools(deed)).toEqual([]);

    await know("viewer");

    expect(deed.offers()).toMatchObject([{ state: "denied" }]);
    expect(new Set(states)).toEqual(new Set(["ready", "unclear", "denied"]));
  });

  test("an agent that calls it anyway hears that nobody knows, and not that there is no such tool", async () => {
    const { deed, did, know } = createTickets();
    const { call } = mcp(deed, free);

    const ask = async (name: string) =>
      (await call(name, { ticket: "1" })).structuredContent;

    expect(await ask("tickets_close")).toEqual({
      status: "unclear",
      why: "One moment",
    });
    expect(await ask("tickets_open")).toEqual({ status: "unknown" });

    await know("viewer");

    expect(await ask("tickets_close")).toEqual({ status: "unknown" });
    expect(did).toEqual([]);
  });

  test("a yes counts for nothing once nobody knows any more", async () => {
    const { deed, did, know, forget } = createTickets();

    deed.draw();
    await know("agent");

    const closed = deed.do.tickets.close({ ticket: "1" });

    await vi.waitFor(() => {
      expect(deed.question()).not.toBe(null);
    });
    forget();
    deed.question()?.answer(true);

    expect(await closed).toEqual({ status: "unclear", why: "One moment" });
    expect(did).toEqual([]);
  });
});

describe("a decision", () => {
  test("a yes runs", async () => {
    const { deed, did, know } = createTickets();

    await know("agent");
    deed.subscribe(() => {
      deed.question()?.answer(true);
    });
    deed.draw();

    expect(await deed.do.tickets.close({ ticket: "2" })).toMatchObject({
      status: "done",
    });
    expect(did).toEqual(["close 2"]);
  });

  test.each([
    { ticket: "2", why: "This one is not yours" },
    { ticket: "3", why: "It is closed" },
    { ticket: "4", why: "It is not there any more" },
  ])("a no says $why", async ({ ticket, why }) => {
    const { deed, know } = createTickets();

    await know("customer");

    expect(await deed.do.tickets.close({ ticket })).toEqual({
      status: "unfit",
      why,
    });
  });

  test("a no for the person is one for every ticket", async () => {
    const { deed, know } = createTickets();

    await know("viewer");

    expect(await deed.do.tickets.close({ ticket: "1" })).toEqual({
      status: "denied",
      why: "Nobody lets you do this",
    });
  });
});

describe("what breaks", () => {
  const create = (may: () => May<{ status: "no" | "unknown" }>) => {
    const errors: string[] = [];

    const deed = new Deed({
      onError: (error) => errors.push(String(error)),
      explain: () => {
        throw new Error("boom");
      },
      actions: {
        a: { b: action({ title: () => "b", can: may, run: vi.fn() }) },
      },
    });

    return { look: deed.do.a.b.look(), errors };
  };

  test("words that break do not turn one answer into another", () => {
    const why = "Something went wrong";

    expect(create(() => ({ status: "no" }))).toMatchObject({
      look: { state: "denied", why },
      errors: ["Error: boom"],
    });
    expect(create(() => ({ status: "unknown" }))).toMatchObject({
      look: { state: "unclear", why },
      errors: ["Error: boom"],
    });
  });

  // Whoever writes no types can answer anything.
  test.each([false, undefined, null, 1, {}, { status: "maybe" }])(
    "%j is no yes, and the app hears of it",
    async (answer) => {
      const errors: unknown[] = [];
      const run = vi.fn();
      const rule: () => May = vi.fn().mockReturnValue(answer);

      const deed = new Deed({
        onError: (error) => errors.push(error),
        actions: {
          a: {
            b: action({ title: () => "b", can: rule, run }),
            c: action({ title: () => "c", when: rule, run }),
          },
        },
        explain: String,
      });

      expect(await deed.do.a.b()).toEqual({
        status: "denied",
        why: "Something went wrong",
      });
      expect(await deed.do.a.c()).toEqual({
        status: "unfit",
        why: "Something went wrong",
      });
      expect(errors).toHaveLength(2);
      expect(run).not.toHaveBeenCalled();
    },
  );

  test("a list without `explain` says so, and nothing runs", () => {
    const errors: string[] = [];

    // The type of this list says nothing about its rules.
    const actions: Actions = {
      a: { b: { title: () => "b", can: () => ({ status: "unknown" }) } },
    };

    const deed = new Deed({
      onError: (error) => errors.push(String(error)),
      actions,
    });

    expect(deed.lookAs("a.b")).toMatchObject({
      state: "unclear",
      why: "Something went wrong",
    });
    expect(errors).toEqual([
      "DeedError: Deed: a rule answered with a decision, and nobody has words for it. Give the Deed an `explain`.",
    ]);
  });
});
