import type { AnyAction } from "src/types/AnyAction";

/**
 * One action with its name.
 *
 * @example
 * ```ts
 * const list = (entries: Entry[]) => entries.map(({ id }) => id);
 * ```
 */
export type Entry = {
  id: `${string}.${string}`;
  group: string;
  action: AnyAction;
};
