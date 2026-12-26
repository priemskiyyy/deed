import type { Actions } from "src/types/Actions";
import type { EachOf } from "src/types/internal/EachOf";
import type { WhoIn } from "src/types/internal/WhoIn";

type Known<One> = One extends unknown
  ? unknown extends WhoIn<One>
    ? never
    : WhoIn<One>
  : never;

/** One that is all of them. */
type Both<Each> = (Each extends unknown ? (one: Each) => void : never) extends (
  one: infer All,
) => void
  ? All
  : never;

/**
 * Whoever the rights of all actions are about. `unknown` when none asks.
 *
 * @example
 * ```ts
 * type Who = WhoOf<typeof deed.options.actions>; // User
 * ```
 */
export type WhoOf<All extends Actions> = Both<Known<EachOf<All>>>;
