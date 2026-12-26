import { createCut } from "src/agents/createCut";
import { createFits } from "src/agents/createFits";
import { readJson } from "src/agents/readJson";
import { collectFields } from "src/rules/collectFields";
import { listEntries } from "src/rules/listEntries";
import { readValue } from "src/rules/readValue";
import type { Json } from "src/types/agents/Json";
import type { Known } from "src/types/agents/Known";
import type { AnyDeed } from "src/types/AnyDeed";
import type { Schema } from "src/types/Schema";

/** Whether the library has something against this field. JSON Schema has no words for a `refine`, and says little about an address. */
const isRefused = (input: Schema | undefined, name: string, value: unknown) => {
  const read = readValue(input, { [name]: value });

  return (
    read.status !== "right" &&
    (read.status !== "wrong" || read.fields.includes(name))
  );
};

/** A circle, a `bigint`, or something else than the input wants is nothing. The agent has to find out by itself. */
const cutOrNothing = (known: Known, value: unknown, shapes: unknown[]) => {
  try {
    const found = readJson(value);

    if (found === undefined) {
      return undefined;
    }

    // Of a result one shape has to be right. Here it may be none, so what is only no certain no does not count.
    const { perhaps } = createFits(known);
    const wanted = shapes.filter((shape) => perhaps.fits(found, shape));

    return createCut(known)(found, [{ anyOf: wanted }]);
  } catch {
    return undefined;
  }
};

/** What of the selection an input asks for, and of that only what it names. Whatever else is on the screen is nobody's business. */
export const readSelected = (
  deed: AnyDeed,
  { input, known }: { input: Schema | undefined; known: Known },
) => {
  const selected: { [name: string]: Json } = {};
  const fields = collectFields(known.root);

  for (const [name, value] of listEntries(deed.selected())) {
    const shapes = fields.flatMap(([field, schema]) => {
      if (field !== name) {
        return [];
      }

      return [schema];
    });

    const json = cutOrNothing(known, value, shapes);

    if (json !== undefined && !isRefused(input, name, value)) {
      selected[name] = json;
    }
  }

  return selected;
};
