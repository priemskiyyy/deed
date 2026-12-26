/**
 * One thing that is not as it was.
 *
 * - `more`: an agent sees, does or hears more than before. Somebody has to look at it.
 * - `other`: anything else.
 *
 * @example
 * ```ts
 * const isWorthALook = ({ weight }: Difference) => weight === "more";
 * ```
 */
export type Difference = { weight: "more" | "other"; what: string };
