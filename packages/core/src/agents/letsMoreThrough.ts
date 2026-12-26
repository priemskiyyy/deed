import { hasNames } from "src/agents/hasNames";
import { hasType } from "src/agents/hasType";
import { isDescribed } from "src/agents/isDescribed";
import type { Json } from "src/types/agents/Json";
import type { JsonSchema } from "src/types/agents/JsonSchema";

/** Whoever has one of these and no `type` leaves it to them what is let through. */
const ELSEWHERE = ["$ref", "allOf", "anyOf", "oneOf", "const", "enum", "not"];

/** Whether a part itself takes this value with more in it than it says a word about. Valibot writes nothing about it, whether it keeps the rest or not, and Zod writes a loose record as it writes a strict one. */
export const letsMoreThrough = (value: Json, part: JsonSchema) => {
  const { type, propertyNames, additionalProperties } = part;

  if (
    type === undefined &&
    !hasNames(part) &&
    ELSEWHERE.some((keyword) => keyword in part)
  ) {
    return false;
  }

  return (
    hasType(value, type) &&
    (propertyNames !== undefined ||
      (additionalProperties !== false && !isDescribed(additionalProperties)))
  );
};
