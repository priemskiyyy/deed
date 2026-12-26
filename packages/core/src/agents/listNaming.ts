import { readPattern } from "src/agents/readPattern";
import { isRecord } from "src/internal/isRecord";
import { listEntries } from "src/rules/listEntries";
import type { JsonSchema } from "src/types/agents/JsonSchema";

const listOwn = (properties: unknown, name: string) => {
  if (!isRecord(properties) || !Object.hasOwn(properties, name)) {
    return [];
  }

  return [properties[name]];
};

const isNamedBy = (pattern: string, name: string) => {
  const expression = readPattern(pattern);

  if (expression === null) {
    throw new Error(`Nobody can read the pattern "${pattern}" in a schema.`);
  }

  return expression.test(name);
};

/** What a part of a schema says about the field of this name, by its name or by a pattern. Nothing, when it does not name it. */
export const listNaming = (
  { properties, patternProperties }: JsonSchema,
  name: string,
) => {
  const matching = listEntries(patternProperties ?? {}).flatMap(
    ([pattern, part]) => {
      if (!isNamedBy(pattern, name)) {
        return [];
      }

      return [part];
    },
  );

  return [...listOwn(properties, name), ...matching];
};
