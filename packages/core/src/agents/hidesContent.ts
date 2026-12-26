import { hasFields } from "src/agents/hasFields";
import type { JsonSchema } from "src/types/agents/JsonSchema";

const FIELDS = ["additionalProperties", "patternProperties", "propertyNames"];

const ITEMS = ["items", "prefixItems"];

/** Whether there is something in a value, and none of the parts that speak about it says what. */
export const hidesContent = (value: object, parts: JsonSchema[]) => {
  const saying = Array.isArray(value) ? ITEMS : FIELDS;

  return (
    Object.keys(value).length > 0 &&
    parts.every(
      (part) =>
        !hasFields(part) &&
        saying.every((keyword) => part[keyword] === undefined),
    )
  );
};
