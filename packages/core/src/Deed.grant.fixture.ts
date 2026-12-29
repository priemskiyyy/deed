import type { Decision, Rights } from "@priemskiyyy/grant";
import { Grant, me, resource } from "@priemskiyyy/grant";
import { action } from "src/action";
import { Deed } from "src/Deed";
import { match } from "ts-pattern";
import { z } from "zod";

type Ticket = { id: string; team: string; author: string; state: string };

const resources = {
  ticket: resource<Ticket>()({
    can: ["read", "close"],
    roles: {
      viewer: ["read"],
      agent: { read: "always", close: "always" },
      customer: { read: { author: me }, close: { author: me } },
    },
    never: { close: { closed: { state: "closed" } } },
    inside: { team: "team" },
  }),
};

export type Person = { id: string; rights: Rights<typeof resources> };

/** What an app writes once: the words for each reason. */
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

/** An app whose rules are in grant. Nobody knows the rights until `know` is called. */
export const createTickets = () => {
  const tickets = new Map<string, Ticket>(
    [
      { id: "1", team: "a", author: "ada", state: "open" },
      { id: "2", team: "a", author: "eve", state: "open" },
      { id: "3", team: "a", author: "ada", state: "closed" },
    ].map((ticket) => [ticket.id, ticket]),
  );

  const grant = new Grant({ resources });
  const did: string[] = [];
  const errors: string[] = [];

  const deed = new Deed({
    who: (): Person => ({ id: "ada", rights: grant.rights.get() }),
    watch: [grant.rights],
    onError: (error) => errors.push(String(error)),
    explain: (reason) => {
      if ("because" in reason) {
        return explain(reason);
      }

      return match(reason)
        .with({ status: "unknown" }, () => "One moment")
        .with({ status: "no" }, () => "Nobody lets you do this")
        .exhaustive();
    },
    actions: {
      tickets: {
        close: action({
          title: () => "Close",
          describe: "Closes one ticket for good",
          kind: "final",
          input: z.object({ ticket: z.string() }),
          can: ({ rights }: Person) => rights.ticket.close.ever(),
          when: ({ ticket: id }, { rights }) => {
            const ticket = tickets.get(id);

            if (ticket === undefined) {
              return "It is not there any more";
            }

            return rights.ticket.close(ticket);
          },
          run: ({ ticket }) => {
            did.push(`close ${ticket}`);
          },
        }),
      },
    },
  });

  return {
    deed,
    grant,
    did,
    errors,
    /** The rights arrive. */
    know: (role: "viewer" | "agent" | "customer") =>
      grant.start({
        who: "ada",
        loaded: {
          revision: 1,
          who: { id: "ada" },
          held: [{ role, on: { type: "team", id: "a" } }],
        },
      }),
    /** Somebody else is here, and nobody knows yet what they may do. */
    forget: () => grant.dispose(),
  };
};
