import type { Actions } from "src/types/Actions";

/**
 * The names of all actions, with their groups.
 *
 * @example
 * ```ts
 * type Id = IdOf<typeof deed.options.actions>; // "notes.archive" | "theme.set"
 * ```
 */
export type IdOf<All extends Actions> = {
  [Group in keyof All & string]: `${Group}.${keyof All[Group] & string}`;
}[keyof All & string];
