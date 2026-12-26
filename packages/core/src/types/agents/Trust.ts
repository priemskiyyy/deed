/**
 * What agents may do. Something final is asked in each of them.
 *
 * - `read`: only what reads.
 * - `ask`: everything they see, and a person says yes to each change.
 * - `free`: everything they see.
 *
 * @example
 * ```ts
 * const trust: Trust = "read";
 * ```
 */
export type Trust = "read" | "ask" | "free";
