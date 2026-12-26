import type { ValibotStep } from "src/agents/known/ValibotStep";
import type { Schema } from "src/types/Schema";

/** What Deed reads of a schema of Valibot: https://valibot.dev/guides/schemas */
export type ValibotSchema = Schema & {
  kind: "schema";
  type: string;
  /** All that a value goes through, one after the other. The first one is the schema itself. */
  pipe?: ValibotStep[];
  fallback?: unknown;
  default?: unknown;
  /** What is in an optional one. */
  wrapped?: ValibotSchema;
  /** Of a `lazy`. It may look at the value first. */
  getter?: (value: unknown) => ValibotSchema;
  /** Of an object, by name. */
  entries?: unknown;
  /** Of a list, or of a tuple. */
  item?: unknown;
  items?: unknown;
  /** Whatever else is in an object or in a tuple. */
  rest?: unknown;
  /** Of a record. */
  key?: unknown;
  value?: unknown;
  /** Its shapes or sides. A `picklist` has plain values here. */
  options?: unknown;
};
