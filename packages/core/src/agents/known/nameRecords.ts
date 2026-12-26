import { noteRecord } from "src/agents/known/noteRecord";
import { listEntries } from "src/rules/listEntries";
import type { JsonSchema } from "src/types/agents/JsonSchema";

/** ArkType writes any name at all as an expression with nothing in it. */
const nameKey = (pattern: string): JsonSchema => {
  if (pattern === "") {
    return { type: "string" };
  }

  return { type: "string", pattern };
};

/** A library writes the names of a record as an expression, and only the library knows how it reads that one. */
export const nameRecords = ({ patternProperties, ...part }: JsonSchema) =>
  listEntries(patternProperties ?? {}).reduce<JsonSchema>(
    (base, [pattern, value]) =>
      noteRecord({ base, key: nameKey(pattern), value }),
    part,
  );
