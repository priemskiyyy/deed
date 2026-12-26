import type { AnyAction } from "src/types/AnyAction";

/**
 * Everything an app can do, in groups.
 *
 * @example
 * ```ts
 * const actions = {
 *   notes: { find: action({ title: () => "Find a note", keys: "/" }) },
 * } satisfies Actions;
 * ```
 */
export type Actions = { [group: string]: { [name: string]: AnyAction } };
