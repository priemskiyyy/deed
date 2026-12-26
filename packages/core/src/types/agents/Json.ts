/**
 * Whatever can be written as JSON.
 *
 * @example
 * ```ts
 * const answer: Json = { notes: [{ id: "1" }] };
 * ```
 */
export type Json =
  string | number | boolean | null | Json[] | { [name: string]: Json };
