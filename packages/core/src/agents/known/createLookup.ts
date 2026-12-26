import type { Seen } from "src/agents/known/Seen";
import type { Change } from "src/types/agents/Change";

/** Finds out what a schema may do to a value, however deep it goes. */
export const createLookup = <Kind extends object>(
  lookInto: (schema: Kind) => Seen<Kind>,
) => {
  const all = new WeakMap<Kind, Change>();

  const look = (schema: Kind, seen: Set<Kind>): Change => {
    // One that is in itself does nothing more there.
    if (seen.has(schema)) {
      return "none";
    }

    seen.add(schema);

    const { own, around, inside } = lookInto(schema);

    const same = [...own, ...around.map((one) => look(one, seen))];
    const deeper = inside.map((one) => look(one, seen));

    if (same.includes("any")) {
      return "any";
    }

    if (same.includes("filled")) {
      return "filled";
    }

    if ([...same, ...deeper].some((change) => change !== "none")) {
      return "inside";
    }

    return "none";
  };

  return (schema: Kind) => {
    const change = all.get(schema) ?? look(schema, new Set());

    all.set(schema, change);

    return change;
  };
};
