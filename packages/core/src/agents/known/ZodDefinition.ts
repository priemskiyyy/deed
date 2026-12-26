import type { ZodCheck } from "src/agents/known/ZodCheck";
import type { ZodSchema } from "src/agents/known/ZodSchema";
import type { Schema } from "src/types/Schema";

/** What Deed reads of the definition of a schema: https://zod.dev/packages/core */
export type ZodDefinition = ZodCheck & {
  type: string;
  checks?: { _zod: { def: ZodCheck } }[];
  coerce?: boolean;
  /** `false` for an `xor`, where only one may be true. */
  inclusive?: boolean;
  catchall?: Schema;
  mode?: string;
  /** Of a record. */
  keyType?: ZodSchema;
};
