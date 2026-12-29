// Typechecked, never run: what a rule may answer, and which words `explain` has to have. With the real grant.
import type {
  Ever,
  Give,
  Decision as GrantDecision,
  Rights,
} from "@priemskiyyy/grant";
import { resource } from "@priemskiyyy/grant";
import { action } from "src/action";
import { Deed } from "src/Deed";
import type { Decision } from "src/types/Decision";
import type { May } from "src/types/May";
import type { ReasonOf } from "src/types/ReasonOf";
import { match } from "ts-pattern";
import { expectTypeOf } from "vitest";
import { z } from "zod";

type Ticket = { id: string; state: string; isLocked: boolean };

const resources = {
  ticket: resource<Ticket>()({
    can: ["close", "delete"],
    roles: { agent: ["close", "delete"] },
    never: {
      close: { closed: { state: "closed" } },
      delete: { locked: { isLocked: true } },
    },
  }),
};

type Person = { rights: Rights<typeof resources> };

declare const person: Person;
declare const ticket: Ticket;

const input = z.object({ ticket: z.string() });

const close = action({
  title: () => "Close",
  input,
  when: ({ ticket: id }, { rights }: Person) => {
    if (id === "") {
      return "There is no ticket";
    }

    return rights.ticket.close(ticket);
  },
  run: () => {},
});

const remove = action({
  title: () => "Delete",
  input,
  can: ({ rights }: Person) => rights.ticket.delete.ever(),
  when: (_, { rights }) => rights.ticket.delete(ticket),
  run: () => {},
});

const open = action({ title: () => "Open", run: () => {} });

// ---- What is right.

expectTypeOf<GrantDecision>().toExtend<Decision>();
expectTypeOf<Ever>().toExtend<Decision>();
expectTypeOf<Give>().toExtend<Decision>();

/** The words of an app for its answers, as the documentation of grant writes them. */
const explain = (decision: GrantDecision<"closed" | "locked">) =>
  match(decision)
    .with({ status: "yes" }, () => "")
    .with({ status: "unknown", because: "rights" }, () => "One moment")
    .with({ status: "unknown", because: "fields" }, () => "Nobody loaded it")
    .with({ status: "no", because: "role" }, ({ needs }) => needs.join())
    .with({ status: "no", because: "row" }, () => "Not this one")
    .with({ status: "no", because: "field" }, () => "Not this field")
    .with({ because: "never", rule: "closed" }, () => "It is closed")
    .with({ because: "never", rule: "locked" }, () => "It is locked")
    .exhaustive();

const deed = new Deed({
  who: () => person,
  explain,
  actions: { tickets: { close, open } },
});

const outcome = await deed.do.tickets.close({ ticket: "1" });

if (outcome.status === "unclear") {
  expectTypeOf(outcome.why).toEqualTypeOf<string>();
}

// Every reason of every rule, and no yes.
expectTypeOf<
  ReasonOf<{ tickets: { close: typeof close; open: typeof open } }>
>().toEqualTypeOf<
  Exclude<ReturnType<Person["rights"]["ticket"]["close"]>, { status: "yes" }>
>();

new Deed({
  who: () => person,
  explain: (reason) => {
    if ("because" in reason) {
      return explain(reason);
    }

    expectTypeOf(reason.status).toEqualTypeOf<"no" | "unknown">();

    return reason.status;
  },
  actions: { tickets: { close, remove } },
});

// Nothing decides, so nobody needs words for it.
expectTypeOf<ReasonOf<{ a: { open: typeof open } }>>().toEqualTypeOf<never>();
new Deed({ actions: { a: { open } } });

// A decision of one's own.
new Deed({
  explain: (reason) => {
    expectTypeOf(reason).toEqualTypeOf<{ status: "unknown" }>();

    return "One moment";
  },
  actions: {
    a: {
      b: action({
        title: () => "b",
        can: ({ isAdmin }: { isAdmin: boolean | null }) => {
          if (isAdmin === null) {
            return { status: "unknown" };
          }

          return isAdmin || "Only an admin";
        },
      }),
    },
  },
  who: () => ({ isAdmin: null }),
});

expectTypeOf<May>().toEqualTypeOf<true | string>();
expectTypeOf<May<Decision>>().toEqualTypeOf<true | string | Decision>();

// ---- What is wrong does not compile.

// @ts-expect-error nobody has words for what grant decides
new Deed({ who: () => person, actions: { tickets: { close } } });

new Deed({
  who: () => person,
  // @ts-expect-error nobody has words for the rule `locked`
  explain: (reason: GrantDecision<"closed">) => reason.status,
  actions: { tickets: { close, delete: remove } },
});

/** The reasons of the actions that were there first. */
const explainClose = (reason: ReasonOf<{ tickets: { close: typeof close } }>) =>
  reason.status;

new Deed({
  who: () => person,
  // @ts-expect-error the words were written before there was an action with the rule `locked`
  explain: explainClose,
  actions: { tickets: { close, delete: remove } },
});

new Deed({
  who: () => person,
  explain: (reason) =>
    match(reason)
      .with({ status: "no" }, () => "No")
      // @ts-expect-error that nobody knows yet is forgotten
      .exhaustive(),
  actions: { tickets: { close } },
});

// @ts-expect-error an answer that nobody knows
action({ title: () => "x", can: () => ({ status: "maybe" }), run: () => {} });

// @ts-expect-error a button cannot wait
action({ title: () => "x", can: async () => true, run: () => {} });
