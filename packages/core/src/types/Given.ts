import type { InOf } from "src/types/InOf";
import type { Empty } from "src/types/internal/Empty";

/**
 * What whoever calls an action has to give.
 *
 * @example
 * ```ts
 * type Input = Given<typeof archive>; // { note: string }
 * ```
 */
export type Given<One> = One extends { input?: infer Input }
  ? [NonNullable<Input>] extends [never]
    ? Empty
    : InOf<NonNullable<Input>>
  : never;
