import type { Decision } from "src/types/Decision";

/**
 * `true`, or why not, in words for whoever asked. With a `Decision`, `explain` of the Deed has the words.
 *
 * @example
 * ```ts
 * const canArchive = (user: User): May => user.isOwner || "Only the owner can do this";
 * ```
 */
export type May<Decided extends Decision = never> = true | string | Decided;
