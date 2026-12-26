import type { Actions } from "src/types/Actions";
import type { IdOf } from "src/types/IdOf";
import type { GivenBy } from "src/types/testing/GivenBy";

/**
 * What to try each action with, one or some. `attack` tries all of them, and `stress` takes one at random each time.
 *
 * @example
 * ```ts
 * const inputs: Inputs<typeof deed.options.actions> = {
 *   "notes.archive": [{ note: "1" }, { note: "2" }],
 *   "theme.set": { theme: "dark" },
 * };
 * ```
 */
export type Inputs<All extends Actions> = {
  [Id in IdOf<All>]?: GivenBy<All, Id> | GivenBy<All, Id>[];
};
