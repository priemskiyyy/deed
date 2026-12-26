import type { Choice } from "src/types/Choice";
import type { Context } from "src/types/Context";
import type { Given } from "src/types/Given";
import type { Got } from "src/types/Got";
import type { IconIn } from "src/types/internal/IconIn";
import type { WhoIn } from "src/types/internal/WhoIn";

/**
 * What a component brings while it is on the screen.
 *
 * @example
 * ```ts
 * const stop = deed.do.notes.find.on({ run: () => input.focus() });
 * ```
 */
export type Brought<One> = {
  /** Does it, instead of whoever did it before. */
  run?: (input: Got<One>, context: Context<WhoIn<One>>) => unknown;
  /** One row in the menu for each. */
  choices?: () => Choice<Given<One>, IconIn<One>>[];
};
