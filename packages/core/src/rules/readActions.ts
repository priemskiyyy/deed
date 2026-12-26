import { DeedError } from "src/DeedError";
import { nameForAgents } from "src/rules/nameForAgents";
import type { Actions } from "src/types/Actions";
import type { Entry } from "src/types/Entry";

/** A number would jump to the front of its group, and a dot would make two names one. */
const NAME = /^[a-z_][\w-]*$/i;

/** What the models take. */
const LONGEST = 64;

const refuse = (message: string) =>
  new DeedError({ code: "WRONG_LIST", message });

const verify = ({ id, group, action }: Entry) => {
  const { title, describe, kind, undo } = action;
  const name = id.slice(group.length + 1);

  if (!NAME.test(group) || !NAME.test(name)) {
    throw refuse(
      `"${id}" cannot be a name. Begin with a letter, and go on with letters, digits, "_" and "-".`,
    );
  }

  if (title === undefined && describe === undefined) {
    throw refuse(`"${id}" has no title and no describe, so nobody can see it.`);
  }

  if (undo !== undefined && (kind === "read" || kind === "final")) {
    throw refuse(`"${id}" is "${kind}", and has an undo.`);
  }

  if (describe !== undefined && id.length > LONGEST) {
    throw refuse(
      `"${id}" is longer than ${LONGEST} letters, and no agent takes that.`,
    );
  }
};

/** Everything of a list under its name, in the order in which it was written. A list that cannot work is refused at once. */
export const readActions = (actions: Actions) => {
  const entries = Object.entries(actions).flatMap(([group, all]) =>
    Object.entries(all).map(([name, action]): Entry => ({
      id: `${group}.${name}`,
      group,
      action,
    })),
  );

  const names = new Map<string, string>();

  for (const entry of entries) {
    const { id } = entry;

    verify(entry);

    const agentName = nameForAgents(id);
    const other = names.get(agentName);

    if (other !== undefined) {
      throw refuse(`"${id}" and "${other}" have the same name for agents.`);
    }

    names.set(agentName, id);
  }

  return new Map(entries.map((entry) => [entry.id, entry]));
};
