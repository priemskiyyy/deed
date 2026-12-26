import type { Actions } from "src/types/Actions";
import type { Got } from "src/types/Got";
import type { Question } from "src/types/Question";

/**
 * A question about any action of a list. The name of the action says what its input is.
 *
 * @example
 * ```ts
 * const describe = (question: QuestionOf<typeof deed.options.actions>) =>
 *   match(question)
 *     .with({ action: "notes.remove" }, ({ input }) => `Delete ${input.note}?`)
 *     .otherwise(({ title }) => `${title}?`);
 * ```
 */
export type QuestionOf<All extends Actions> = {
  [Group in keyof All & string]: {
    [Name in keyof All[Group] & string]: Question<
      `${Group}.${Name}`,
      Got<All[Group][Name]>
    >;
  }[keyof All[Group] & string];
}[keyof All & string];
