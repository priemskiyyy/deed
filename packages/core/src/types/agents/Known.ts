import type { JsonSchema } from "src/types/agents/JsonSchema";
import type { Library } from "src/types/agents/Library";

/** What Deed itself knows about a schema. */
export type Known = {
  root: JsonSchema;
  /** Nobody, for a library that Deed does not know. Then JSON Schema has to say it all. */
  library?: Library;
};
