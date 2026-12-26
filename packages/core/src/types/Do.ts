import type { Actions } from "src/types/Actions";
import type { Handle } from "src/types/Handle";

/**
 * All actions of a list, ready to be called.
 *
 * @example
 * ```ts
 * const { notes }: Do<typeof deed.options.actions> = deed.do;
 * ```
 */
export type Do<All extends Actions> = {
  [Group in keyof All]: {
    [Name in keyof All[Group]]: Handle<All[Group][Name]>;
  };
};
