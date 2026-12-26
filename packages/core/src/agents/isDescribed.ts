import { NOTE } from "src/agents/known/NOTE";
import { readParts } from "src/agents/readParts";
import { isRecord } from "src/internal/isRecord";
import type { JsonSchema } from "src/types/agents/JsonSchema";

/** Any of them says something about a value. A title and a description do not. */
const SAYING = [
  "$ref",
  "additionalProperties",
  "const",
  "enum",
  "items",
  "not",
  "patternProperties",
  "prefixItems",
  "properties",
  "propertyNames",
  "type",
];

/** Whether a schema says anything about a value. With `{}` or `true` it may be anything, and anything is no name. ArkType and Effect write the same for a class, a date, and whatever else they cannot write. */
export const isDescribed = (part: unknown): part is JsonSchema => {
  if (!isRecord(part)) {
    return false;
  }

  const [all, ...unions] = [part["allOf"], part["anyOf"], part["oneOf"]];

  return (
    part[NOTE.untold] === true ||
    SAYING.some((keyword) => part[keyword] !== undefined) ||
    readParts(all).some(isDescribed) ||
    // Whatever may be anything or `null` may be anything.
    unions.some(
      (union) => union !== undefined && readParts(union).every(isDescribed),
    )
  );
};
