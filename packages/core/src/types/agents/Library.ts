import type { Answer } from "src/types/agents/Answer";
import type { Change } from "src/types/agents/Change";
import type { JsonSchema } from "src/types/agents/JsonSchema";

/** The library that a schema is from. It knows more than it has written as JSON Schema. */
export type Library = {
  /** Asks it about a part of the schema. A `refuses` is certain, also for a value that came out of this very part. */
  ask: (part: JsonSchema, value: unknown) => Answer;
  findChange: (part: JsonSchema) => Change;
};
