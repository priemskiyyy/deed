import type { Actions } from "src/types/Actions";
import type { Given } from "src/types/Given";
import type { EachOf } from "src/types/internal/EachOf";

type GivenOf<All extends Actions> =
  EachOf<All> extends infer One
    ? One extends unknown
      ? Given<One>
      : never
    : never;

type NameOf<Input> = Input extends unknown ? keyof Input : never;

// A field that one of them does not have is not `unknown` there. It is not there.
type ValueOf<Input, Name extends PropertyKey> = Input extends unknown
  ? Name extends keyof Input
    ? Input[Name]
    : never
  : never;

/**
 * Whatever can be selected: every field that some action needs. `null` and `undefined` say that nothing is.
 *
 * @example
 * ```ts
 * type Selection = SelectionOf<typeof deed.options.actions>; // { note?: string | null }
 * ```
 */
export type SelectionOf<All extends Actions> = {
  [Name in NameOf<GivenOf<All>>]?:
    ValueOf<GivenOf<All>, Name> | null | undefined;
};
