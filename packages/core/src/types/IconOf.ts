import type { Actions } from "src/types/Actions";
import type { EachOf } from "src/types/internal/EachOf";
import type { IconIn } from "src/types/internal/IconIn";

type Known<One> = One extends unknown
  ? unknown extends IconIn<One>
    ? never
    : IconIn<One>
  : never;

/**
 * The icons of all actions.
 *
 * @example
 * ```ts
 * type Icon = IconOf<typeof deed.options.actions>;
 * ```
 */
export type IconOf<All extends Actions> = Known<EachOf<All>>;
