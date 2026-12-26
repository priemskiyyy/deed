/**
 * What an action does to things.
 *
 * - `read`: it changes nothing.
 * - `change`: it changes something.
 * - `final`: it cannot be taken back, so a person always says yes first.
 *
 * @example
 * ```ts
 * const kind: Kind = "final";
 * ```
 */
export type Kind = "read" | "change" | "final";
