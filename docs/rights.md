---
title: "Rights"
description: "Rules from grant, from the rule to the button to the server, and what each part does while nobody knows yet."
---

# Rights

`can` and `when` answer `true`, or why not. They may also hand on what somebody else decided. [`@priemskiyyy/grant`](https://github.com/priemskiyyy/grant) keeps the rules of an app in one place, and each of its answers fits:

```ts
import { action } from "@priemskiyyy/deed";
import { z } from "zod";
import { api } from "src/api";
import type { Person } from "src/deed";

export const read = action({
  title: () => "Mark as read",
  input: z.object({ ticket: z.string() }),
  when: ({ ticket }, { rights }: Person) => rights.ticket.read(api.get(ticket)),
  run: ({ ticket }) => api.markAsRead(ticket),
});
```

The menu, the key, the button, your code and agents all follow that one line.

Deed does not depend on grant. Whatever has a `status` of `yes`, `no` or `unknown` is a decision.

## The whole way

**The rules** are for the app and for the server:

```ts
// src/resources.ts
import { me, resource } from "@priemskiyyy/grant";

export type Ticket = {
  id: string;
  team: string;
  author: string;
  state: "open" | "closed";
};

export const resources = {
  ticket: resource<Ticket>()({
    can: ["read", "close"],
    roles: {
      agent: ["read", "close"],
      customer: { read: { author: me }, close: { author: me } },
    },
    never: { close: { closed: { state: "closed" } } },
    inside: { team: "team" },
  }),
};
```

**The app** loads the roles of whoever is signed in:

```ts
// src/grant.ts
import { Grant } from "@priemskiyyy/grant";
import { resources } from "src/resources";

export const grant = new Grant({
  resources,
  adapter: {
    load: async ({ signal }) => (await fetch("/rights", { signal })).json(),
  },
});

export const signIn = (person: string) => grant.start({ who: person });
```

**The words** are yours, once for each reason:

```ts
// src/explain.ts
import type { Decision } from "@priemskiyyy/grant";
import { match } from "ts-pattern";

export const explain = (decision: Decision<"closed">) =>
  match(decision)
    .with({ status: "yes" }, () => "")
    .with({ status: "unknown", because: "rights" }, () => "One moment")
    .with(
      { status: "unknown", because: "fields" },
      ({ fields }) => `Nobody loaded ${fields.join(" and ")}`,
    )
    .with(
      { status: "no", because: "role" },
      ({ needs }) => `Only for ${needs.join(" or ")}`,
    )
    .with({ status: "no", because: "row" }, () => "This one is not yours")
    .with(
      { status: "no", because: "field" },
      ({ fields }) => `Not ${fields.join(" and ")}`,
    )
    .with({ because: "never", rule: "closed" }, () => "It is closed")
    .exhaustive();
```

**The Deed** gets the rights as its person, and hears when they change:

```ts
// src/deed.ts
import { action, Deed } from "@priemskiyyy/deed";
import type { Rights } from "@priemskiyyy/grant";
import { z } from "zod";
import { api } from "src/api";
import { explain } from "src/explain";
import { grant } from "src/grant";
import type { resources } from "src/resources";

export type Person = { rights: Rights<typeof resources> };

export const deed = new Deed({
  who: (): Person => ({ rights: grant.rights.get() }),
  watch: [grant.rights, api],
  explain,
  actions: {
    tickets: {
      close: action({
        title: () => "Close",
        keys: "C",
        describe: "Closes one ticket",
        kind: "change",
        input: z.object({
          ticket: z.string().describe("The id of a ticket"),
        }),
        when: ({ ticket: id }, { rights }: Person) => {
          const ticket = api.find(id);

          if (ticket === undefined) {
            return "This ticket is not here";
          }

          return rights.ticket.close(ticket);
        },
        run: ({ ticket }, { signal }) => api.close(ticket, { signal }),
      }),
    },
  },
});
```

As soon as one rule answers with a decision, a Deed without `explain` does not compile, and neither does an `explain` that forgets a reason of one of your rules. It gets every reason, and never a yes. Without `grant.rights` in `watch`, the menu would not hear that the rights are there.

**The button** has nothing to say about rights:

```tsx
// src/CloseButton.tsx
import { useAction } from "@priemskiyyy/deed-react";
import { deed } from "src/deed";

export const CloseButton = ({ ticket }: { ticket: string }) => {
  const { title, state, why, isRunning, run } = useAction(
    deed.do.tickets.close,
    { ticket },
  );

  return (
    <button
      aria-busy={state === "unclear"}
      disabled={state !== "ready" || isRunning}
      title={why ?? undefined}
      onClick={run}
    >
      {title}
    </button>
  );
};
```

**The server checks again.** All of the above runs in the hands of whoever uses the app, and they can call your server without it. So it asks the same rules, with the roles and the ticket from its own database:

```ts
// src/server/closeTicket.ts
import { admit } from "@priemskiyyy/grant";
import { db } from "src/server/db";
import { grant } from "src/server/grant";

const CODES = { forbidden: 403, notFound: 404, unavailable: 503 };

/** `person` comes from your session, and never from the request. */
export const closeTicket = async (person: string, id: string) => {
  const admission = admit(await grant.for(person), {
    action: "ticket.close",
    row: await db.findTicket(id),
  });

  if (admission.status !== "yes") {
    return Response.json(admission, { status: CODES[admission.status] });
  }

  await db.closeTicket(id);

  return Response.json({ status: "ok" });
};
```

A `run` that gets a 403 should throw. The outcome is `failed` then, and nobody believes that the ticket is closed.

## While nobody knows

In the first second of an app nobody knows the rights. Grant answers `unknown`, and that is no no. In Deed it is a state of its own, `unclear`, and `why` has your words for it:

| Who asks                       | While it is `unclear`                                                                                       |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| A button, a row of the menu    | `state` is `unclear`. Show that it waits, and not that it is forbidden                                      |
| A key                          | Whoever listens presses only a row that is `ready`. Pressed anyway, nothing runs                            |
| `deed.do`, `press`, `deed.run` | Nothing runs and nobody is asked. The outcome is `unclear`                                                  |
| A question that is open        | The rules are asked again after the yes. When the rights are gone by then, it does not run and is `unclear` |
| An agent that calls the tool   | Nothing runs and nobody is asked. It hears `unclear`                                                        |

### What an agent sees

- **`can` answers `unknown`:** the tool is not in the list. With `webmcp` it comes by itself once it is known.
- **`when` answers `unknown`:** `when` needs the input. So a tool with an input that has to be there stays in the list, such as `tickets.close` above, and only a call hears `unclear`.
- **The action can be asked without an input,** because it has none or everything in it is optional: `when` is asked like that for the list, and an `unknown` hides the tool. That also happens when all the rights are known, because a rule that gets no ticket can answer `unknown`, too. So answer in words where the ticket is missing. That is a no of `when`, and the tool stays: `ticket === undefined ? "Which ticket?" : rights.ticket.close(find(ticket))`.

### Afterwards

Once it is known, everything that is in `watch` says so, and the button is ready or says why not. Nothing that was pressed before runs by itself then.

An answer can also stay `unknown`. The reason `fields` says that the ticket came without something that a rule looks at. That is a mistake in the app, so say it in words that you will notice.

A test has to know the rights as well. Without them [`attack`](./testing.md) says that `"tickets.close" was not done: unclear, One moment.`

## `can` or `when`

`can` gets only the person, and `when` the input too. So a rule about one ticket belongs into `when`. A no of `when` is `unfit`: the row stays, with its reason, and an agent sees the tool.

A no of `can` is `denied`, and no agent sees it. For somebody who may close no ticket at all, ask grant without one:

```ts
import { action, Deed } from "@priemskiyyy/deed";
import { z } from "zod";
import { api } from "src/api";
import type { Person } from "src/deed";
import { explain } from "src/explain";
import { grant } from "src/grant";

export const deed = new Deed({
  who: (): Person => ({ rights: grant.rights.get() }),
  watch: [grant.rights, api],
  explain: (reason) => {
    if ("because" in reason) {
      return explain(reason);
    }

    // `ever` gives no reason.
    return reason.status === "unknown" ? "One moment" : "You close no tickets";
  },
  actions: {
    tickets: {
      close: action({
        title: () => "Close",
        input: z.object({ ticket: z.string() }),
        can: ({ rights }: Person) => rights.ticket.close.ever(),
        when: ({ ticket }, { rights }) => rights.ticket.close(api.get(ticket)),
        run: ({ ticket }, { signal }) => api.close(ticket, { signal }),
      }),
    },
  },
});
```

## Agents on a server

Load the rights before you ask for the tools. When they cannot be loaded, `grant.blank()` knows nothing, and an agent hears `unclear` instead of a no that is not true:

```ts
import { mcp } from "@priemskiyyy/deed/agents";
import { deed } from "src/deed";
import { grant } from "src/server/grant";

export const serve = async (person: string) => {
  const outcome = await grant.for(person);

  if (outcome.status === "unavailable") {
    return mcp(deed.for({ rights: grant.blank() }));
  }

  return mcp(deed.for({ rights: outcome.rights }));
};
```

## The files behind the samples

```ts
// src/api.ts
import type { Ticket } from "src/resources";

const tickets = new Map<string, Ticket>();
const listeners = new Set<() => void>();

const find = (id: string) => tickets.get(id);

export const api = {
  find,
  /** A rule that throws says no, and `onError` hears of it. */
  get: (id: string): Ticket => {
    const ticket = find(id);

    if (ticket === undefined) {
      throw new Error("There is no such ticket");
    }

    return ticket;
  },
  markAsRead: (id: string) => fetch(`/tickets/${id}/read`, { method: "POST" }),
  close: async (id: string, { signal }: { signal: AbortSignal }) => {
    const { ok } = await fetch(`/tickets/${id}/close`, {
      method: "POST",
      signal,
    });

    if (!ok) {
      throw new Error("The server did not close it");
    }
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
// src/server/grant.ts
import { Grant } from "@priemskiyyy/grant";
import { resources } from "src/resources";
import { db } from "src/server/db";

export const grant = new Grant({
  resources,
  adapter: { load: ({ who }) => db.loadRights(who) },
});
```

```ts
// src/server/db.ts
import type { AdapterAnswer } from "@priemskiyyy/grant";
import type { resources, Ticket } from "src/resources";

const tickets = new Map<string, Ticket>();

export const db = {
  loadRights: async (
    person: string,
  ): Promise<AdapterAnswer<typeof resources>> => ({
    revision: 1,
    who: { id: person },
    held: [{ role: "agent", on: { type: "team", id: "support" } }],
  }),
  findTicket: async (id: string) => tickets.get(id),
  closeTicket: async (id: string) => {
    const ticket = tickets.get(id);

    if (ticket !== undefined) {
      tickets.set(id, { ...ticket, state: "closed" });
    }
  },
};
```
