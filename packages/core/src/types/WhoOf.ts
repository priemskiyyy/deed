import type { Actions } from "src/types/Actions";
import type { EachOf } from "src/types/internal/EachOf";
import type { WhoIn } from "src/types/internal/WhoIn";

/** The question of each action about the person. As a function, because `User | null` is one answer, and a union of them would look like two questions. */
type Asks<One> = One extends unknown
  ? unknown extends WhoIn<One>
    ? never
    : (who: WhoIn<One>) => void
  : never;

/**
 * Whoever the rights of all actions are about. `unknown` when none asks.
 *
 * @example
 * ```ts
 * type Who = WhoOf<typeof deed.options.actions>; // User
 * ```
 */
export type WhoOf<All extends Actions> =
  Asks<EachOf<All>> extends (who: infer Who) => void ? Who : never;
