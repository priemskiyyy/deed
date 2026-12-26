import type { Empty } from "src/types/internal/Empty";

/**
 * What a schema makes of it.
 *
 * @example
 * ```ts
 * const note = z.object({ note: z.string(), at: z.number().default(0) });
 * type Input = OutOf<typeof note>; // { note: string; at: number }
 * ```
 */
export type OutOf<S> = S extends { "~standard": { types?: infer Types } }
  ? NonNullable<Types> extends { output: infer Out }
    ? Out
    : never
  : Empty;
