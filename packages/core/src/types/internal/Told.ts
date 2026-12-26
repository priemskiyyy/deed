import type { JsonSchema } from "src/types/agents/JsonSchema";
import type { Known } from "src/types/agents/Known";

/** What an agent reads of a schema, and what Deed itself knows about it, or why there are no words for it. */
export type Told<Found extends JsonSchema = JsonSchema> =
  | { isTold: true; schema: Found; known: Known }
  | { isTold: false; error: unknown };
