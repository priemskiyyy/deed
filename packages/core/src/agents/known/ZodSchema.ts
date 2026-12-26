import type { ZodDefinition } from "src/agents/known/ZodDefinition";
import type { Schema } from "src/types/Schema";

export type ZodSchema = Schema & {
  _zod: {
    def: ZodDefinition;
    /** What a `lazy` stands for, always the same one. */
    innerType?: unknown;
  };
};
