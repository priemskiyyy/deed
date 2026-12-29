import type { Actions } from "src/types/Actions";
import type { Decision } from "src/types/Decision";
import type { DecidedIn } from "src/types/internal/DecidedIn";
import type { EachOf } from "src/types/internal/EachOf";

type Without<Decided extends Decision> = Decided extends { status: "yes" }
  ? never
  : Decided["status"] extends "no" | "unknown"
    ? Decided
    : Decided & { status: "no" | "unknown" };

/**
 * Everything that the rules of a list decide and that is no yes. `explain` needs words for each. `never` when no rule answers with a `Decision`.
 *
 * @example
 * ```ts
 * type Reason = ReasonOf<typeof actions>;
 * ```
 */
export type ReasonOf<All extends Actions> = Without<DecidedIn<EachOf<All>>>;
