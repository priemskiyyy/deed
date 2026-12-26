/**
 * What came of taking something back.
 *
 * @example
 * ```ts
 * const undone = await deed.undo();
 *
 * if (undone?.status === "failed") {
 *   showTryAgain();
 * }
 * ```
 */
export type Undone = { status: "done" } | { status: "failed"; error: unknown };
