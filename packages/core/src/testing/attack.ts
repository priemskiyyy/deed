import { readValue } from "src/rules/readValue";
import { checkAgents } from "src/testing/attack/checkAgents";
import { checkChoices } from "src/testing/attack/checkChoices";
import { checkWords } from "src/testing/attack/checkWords";
import { explainOutcome } from "src/testing/attack/explainOutcome";
import { readChoices } from "src/testing/attack/readChoices";
import { tryAction } from "src/testing/attack/tryAction";
import { endSentence } from "src/testing/endSentence";
import { readSamples } from "src/testing/readSamples";
import type { Entry } from "src/types/Entry";
import type { ActionsOf } from "src/types/testing/ActionsOf";
import type { AnyApp } from "src/types/testing/AnyApp";
import type { Inputs } from "src/types/testing/Inputs";

/**
 * Does every action in a fresh app, and says where it is not what it says it is. An empty list says that nothing was found.
 *
 * `create` gives a new app each time, with stand-ins for whatever costs money. `state` is everything that an action may change.
 *
 * @example
 * ```ts
 * test("every action is what it says it is", async () => {
 *   const found = await attack(createApp, {
 *     inputs: { "notes.archive": { note: "1" } },
 *   });
 *
 *   expect(found).toEqual([]);
 * });
 * ```
 */
export const attack = async <App extends AnyApp>(
  create: () => App | Promise<App>,
  { inputs = {} }: { inputs?: Inputs<ActionsOf<App["deed"]>> } = {},
) => {
  const { deed } = await create();
  const entries = deed.known();
  const samples = readSamples(inputs);

  const tryWith = async (entry: Entry, input: object) => {
    const { id, action } = entry;

    if (readValue(action.input, input).status !== "right") {
      return [`"${id}" was not tried. Give inputs["${id}"].`];
    }

    const { outcome, found } = await tryAction(await create(), entry, input);

    if (outcome.status === "done") {
      return found;
    }

    return [
      endSentence(`"${id}" was not done: ${explainOutcome(outcome)}`),
      ...found,
    ];
  };

  const found = [
    ...checkWords(entries),
    ...checkAgents(entries),
    ...checkChoices(deed),
  ];

  for (const entry of entries) {
    const { id, action } = entry;

    // A component does it, and there is none here.
    if (action.run === undefined) {
      continue;
    }

    // A row of the menu has all that it needs.
    const own = readChoices(action).map(({ input }) => input);
    const [first = {}, ...others] = samples.get(id) ?? own;

    for (const input of [first, ...others]) {
      found.push(...(await tryWith(entry, input)));
    }
  }

  return Array.from(new Set(found));
};
