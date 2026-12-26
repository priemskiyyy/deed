import type { AnyDeed } from "src/types/AnyDeed";

/** The rows of the menu that have everything they need. */
export const checkChoices = (deed: AnyDeed) => {
  const ids = new Set<string>();

  return deed.offers().flatMap(({ id, action, state }) => {
    if (id === action) {
      return [];
    }

    const found: string[] = [];

    if (ids.has(id)) {
      found.push(`Two choices of "${action}" have the same id: "${id}".`);
    }

    ids.add(id);

    if (state === "incomplete") {
      found.push(`The input of the choice "${id}" does not fit "${action}".`);
    }

    return found;
  });
};
