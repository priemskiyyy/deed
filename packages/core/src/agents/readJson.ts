import type { Found } from "src/types/agents/Found";
import type { Json } from "src/types/agents/Json";

const parse: (text: string) => Json = JSON.parse;

/** The value as an agent gets it: a date is a text, and a function is nothing. Throws for a circle and for a `bigint`. */
export const readJson = (value: unknown): Found | undefined => {
  // It says nothing at all for `undefined`, whatever its type says.
  const text: string | undefined = JSON.stringify(value);

  if (text === undefined) {
    return undefined;
  }

  return { json: parse(text), was: value };
};
