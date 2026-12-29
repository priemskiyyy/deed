import type { Choice } from "src/types/Choice";
import type { Context } from "src/types/Context";
import type { Decision } from "src/types/Decision";
import type { InOf } from "src/types/InOf";
import type { ForAgents } from "src/types/internal/ForAgents";
import type { May } from "src/types/May";
import type { OutOf } from "src/types/OutOf";
import type { Schema } from "src/types/Schema";

/**
 * One thing that an app can do. Write it with `action()`, which finds out the types.
 *
 * @example
 * ```ts
 * type Archive = Action<typeof noteSchema, Promise<void>, User>;
 * ```
 */
export type Action<
  Input extends Schema<object, unknown> | undefined = undefined,
  Result = unknown,
  Who = unknown,
  Icon = never,
  Can extends May<Decision> = May,
  When extends May<Decision> = May,
> = {
  /** For people: the menu, the button, the list of shortcuts. */
  title?: () => string;
  icon?: Icon;
  /** Other words that somebody may look for. */
  keywords?: () => string[];
  /** In the grammar of whoever listens for keys, such as `Mod+K`, `E` or `G then I`. */
  keys?: string;
  input?: Input;
  /** What an agent hears of the result. Without it, only that it is done. */
  output?: Schema;
  /** Whether this person may do it at all. */
  can?: (who: Who) => Can;
  /** Whether it makes sense for this very thing. */
  when?: (input: OutOf<Input>, who: Who) => When;
  /** One row in the menu for each, instead of one that asks for more. */
  choices?: () => Choice<NoInfer<InOf<Input>>, NoInfer<Icon>>[];
  /** Without it, a component does it while it is on the screen. */
  run?: (input: OutOf<Input>, context: Context<Who>) => Result;
  /** Only for a change. What reads has nothing to take back, and what is final cannot. */
  undo?: (
    input: OutOf<Input>,
    result: Awaited<Result>,
    context: Context<Who>,
  ) => unknown;
} & ForAgents;
