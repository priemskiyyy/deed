import type { Empty } from "src/types/internal/Empty";

/**
 * What has to be given to a schema. An action without a schema needs nothing.
 *
 * @example
 * ```ts
 * const note = z.object({ note: z.string(), at: z.number().default(0) });
 * type Input = InOf<typeof note>; // { note: string; at?: number }
 * ```
 */
export type InOf<S> = S extends { "~standard": { types?: infer Types } }
  ? NonNullable<Types> extends { input: infer In }
    ? In
    : never
  : Empty;
