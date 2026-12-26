import type { Empty } from "src/types/internal/Empty";
import type { OutOf } from "src/types/OutOf";

/**
 * What `run` gets: the input as the schema made it.
 *
 * @example
 * ```ts
 * type Input = Got<typeof archive>; // { note: string }
 * ```
 */
export type Got<One> = One extends { input?: infer Input }
  ? [NonNullable<Input>] extends [never]
    ? Empty
    : OutOf<NonNullable<Input>>
  : never;
