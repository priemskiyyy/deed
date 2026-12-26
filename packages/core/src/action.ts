import type { Action } from "src/types/Action";
import type { Choice } from "src/types/Choice";
import type { Fits } from "src/types/internal/Fits";
import type { TakenBack } from "src/types/internal/TakenBack";
import type { Schema } from "src/types/Schema";

/**
 * Gives the parts of one action their types.
 *
 * @example
 * ```ts
 * const archive = action({
 *   title: () => t("Archive"),
 *   keys: "E",
 *   describe: "Archives one note. It can be brought back.",
 *   kind: "change",
 *   input: z.object({ note: z.string() }),
 *   can: (user: User) => user.isOwner || t("Only the owner can do this"),
 *   run: ({ note }, { signal }) => api.archive(note, { signal }),
 *   undo: ({ note }) => api.restore(note),
 * });
 * ```
 */
export const action = <
  Input extends Schema<object, unknown> | undefined = undefined,
  Result = unknown,
  Who = unknown,
  Icon = never,
  Output extends Schema | undefined = undefined,
  // Here only so that `"dark"` stays `"dark"` in a choice, and does not become a string.
  const Rows extends Choice<unknown>[] = [],
>(
  one: Action<Input, Result, Who, Icon> & {
    choices?: () => Rows;
    output?: Output;
  } & Fits<NoInfer<Result>, NoInfer<Output>> &
    TakenBack,
  // Without it an action inside `new Deed()` is taken for what the list allows, and not for what it is.
): Action<NoInfer<Input>, Result, Who, NoInfer<Icon>> => one;
