/**
 * `true`, or why not, in words for whoever asked.
 *
 * @example
 * ```ts
 * const canArchive = (user: User): May => user.isOwner || "Only the owner can do this";
 * ```
 */
export type May = true | string;
