import { fingerprint } from "src/rules/fingerprint";
import { listNames } from "src/testing/outline/listNames";
import type { Kind } from "src/types/Kind";
import type { Difference } from "src/types/testing/Difference";
import type { Outline } from "src/types/testing/Outline";

type One = Outline[string];

const STRENGTH: { [Name in Kind]: number } = { read: 0, change: 1, final: 2 };

const isSame = (one: unknown, other: unknown) =>
  fingerprint(one) === fingerprint(other);

const more = (what: string): Difference => ({ weight: "more", what });
const other = (what: string): Difference => ({ weight: "other", what });

const compareText = (
  id: string,
  name: "title" | "keys",
  { [name]: before }: One,
  { [name]: after }: One,
): Difference[] => {
  if (before === after) {
    return [];
  }

  if (after === undefined) {
    return [other(`"${id}" has no ${name} any more. It had "${before}".`)];
  }

  if (before === undefined) {
    return [other(`"${id}" has the ${name} "${after}" now.`)];
  }

  return [other(`"${id}" has the ${name} "${after}", and had "${before}".`)];
};

const compareHeard = (id: string, before: One, after: One): Difference[] => {
  const known = before.agents?.output;
  const now = after.agents?.output;

  if (isSame(known, now)) {
    return [];
  }

  if (now === undefined) {
    return [other(`Agents hear nothing of "${id}" any more.`)];
  }

  const names = listNames(known ?? {});
  const added = Array.from(listNames(now)).filter((name) => !names.has(name));

  if (added.length > 0) {
    return [more(`Agents hear more of "${id}": ${added.join(", ")}.`)];
  }

  // Another type of a field, or a record in place of an object, may let out more too.
  return [more(`Agents hear something else of "${id}".`)];
};

const compareAgents = (id: string, before: One, after: One): Difference[] => {
  if (before.agents === undefined && after.agents === undefined) {
    return [];
  }

  if (after.agents === undefined) {
    return [other(`Agents do not see "${id}" any more.`)];
  }

  if (before.agents === undefined) {
    return [more(`Agents see "${id}", and it is "${after.kind}".`)];
  }

  const found = compareHeard(id, before, after);

  if (before.agents.isUntrusted && !after.agents.isUntrusted) {
    found.push(
      more(`Agents trust the words of others that come out of "${id}".`),
    );
  }

  if (!before.agents.isUntrusted && after.agents.isUntrusted) {
    found.push(
      other(`Agents are told that "${id}" answers with words of others.`),
    );
  }

  if (!isSame(before.agents.input, after.agents.input)) {
    found.push(other(`Agents send something else to "${id}".`));
  }

  if (before.agents.describe !== after.agents.describe) {
    found.push(other(`"${id}" is described in other words.`));
  }

  return found;
};

const compareKind = (id: string, before: One, after: One): Difference[] => {
  if (before.kind === after.kind) {
    return [];
  }

  const what = `"${id}" was "${before.kind}", and is "${after.kind}".`;

  // Whoever is less strict is asked for less, and `read` is free for every agent.
  if (STRENGTH[after.kind] < STRENGTH[before.kind]) {
    return [more(what)];
  }

  return [other(what)];
};

const compareOne = (id: string, before: One, after: One) => {
  const found = [
    ...compareAgents(id, before, after),
    ...compareKind(id, before, after),
    ...compareText(id, "title", before, after),
    ...compareText(id, "keys", before, after),
  ];

  if (before.canUndo && !after.canUndo) {
    found.push(other(`"${id}" cannot be taken back any more.`));
  }

  if (!before.canUndo && after.canUndo) {
    found.push(other(`"${id}" can be taken back now.`));
  }

  return found;
};

/**
 * Says what changed between two outlines, and whether an agent sees, does or hears more than before.
 *
 * @example
 * ```ts
 * const found = compareOutlines(locked, outline(deed));
 *
 * expect(found.filter(({ weight }) => weight === "more")).toEqual([]);
 * ```
 */
export const compareOutlines = (before: Outline, after: Outline) => {
  const gone = Object.keys(before).flatMap((id) => {
    if (Object.hasOwn(after, id)) {
      return [];
    }

    return [other(`"${id}" is gone.`)];
  });

  const found = Object.entries(after).flatMap(([id, one]) => {
    const known = before[id];

    if (known !== undefined) {
      return compareOne(id, known, one);
    }

    if (one.agents === undefined) {
      return [other(`"${id}" is new.`)];
    }

    return [more(`"${id}" is new, agents see it, and it is "${one.kind}".`)];
  });

  return [...gone, ...found];
};
