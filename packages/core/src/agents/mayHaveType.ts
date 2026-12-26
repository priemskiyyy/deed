import { hasType } from "src/agents/hasType";
import { mayBeObject } from "src/agents/mayBeObject";
import type { Json } from "src/types/agents/Json";
import type { JsonSchema } from "src/types/agents/JsonSchema";

/** What JSON may have made it out of. A date becomes a text, and what is no number at all becomes `null`. */
const listOrigins = (value: Json, part: JsonSchema): Json[] => {
  if (value === null) {
    return [0];
  }

  if (typeof value === "string" || mayBeObject(value, part)) {
    return [{}];
  }

  return [];
};

/** Whether a value was of the `type` of a part of a JSON Schema, before it became JSON. */
export const mayHaveType = (value: Json, part: JsonSchema) =>
  [value, ...listOrigins(value, part)].some((one) =>
    hasType(one, part["type"]),
  );
