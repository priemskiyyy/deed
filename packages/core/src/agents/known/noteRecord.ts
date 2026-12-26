import { NOTE } from "src/agents/known/NOTE";
import { readParts } from "src/agents/readParts";
import type { JsonSchema } from "src/types/agents/JsonSchema";

type RecordContext = { base: JsonSchema; key: JsonSchema; value: unknown };

/** Notes a record beside the fields that have a name, for `learn` to put next to them. */
export const noteRecord = ({
  base,
  key,
  value,
}: RecordContext): JsonSchema => ({
  ...base,
  [NOTE.records]: [
    ...readParts(base[NOTE.records]),
    {
      type: "object",
      propertyNames: key,
      additionalProperties: value,
    },
  ],
});
