import type { JsonSchema } from "src/types/agents/JsonSchema";
import type { Known } from "src/types/agents/Known";
import type { Side } from "src/types/agents/Side";
import type { Schema } from "src/types/Schema";

/** Finds out what a library knows about a schema and has not written. */
export type Knowing = (asked: {
  schema: Schema;
  side: Side;
  /** Has the library write a schema, once more and with options of its own. */
  write: (
    schema: Schema,
    libraryOptions?: { [option: string]: unknown },
  ) => JsonSchema;
}) => Known;
