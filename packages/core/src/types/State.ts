import type { Look } from "src/types/Look";

/**
 * Whether something can be done now, and if not, why. See `Look`.
 *
 * @example
 * ```ts
 * const isShown = (state: State) => state !== "absent" && state !== "incomplete";
 * ```
 */
export type State = Look["state"];
