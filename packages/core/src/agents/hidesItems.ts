import { readParts } from "src/agents/readParts";
import type { JsonSchema } from "src/types/agents/JsonSchema";

/** Whether a list has to have more in it than anything says about it. ArkType writes no more than how many there are, where something else has to come last. */
export const hidesItems = (parts: JsonSchema[]) => {
  const named = parts.map(({ prefixItems }) => readParts(prefixItems).length);

  return (
    parts.every(({ items }) => items === undefined) &&
    parts.some(
      ({ minItems }) =>
        typeof minItems === "number" && minItems > Math.max(...named),
    )
  );
};
