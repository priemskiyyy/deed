/**
 * Tells the hooks which Deed the app has. Extend it once, next to the Deed.
 *
 * @example
 * ```ts
 * declare module "@priemskiyyy/deed-react" {
 *   interface Register {
 *     deed: typeof deed;
 *   }
 * }
 * ```
 */
export interface Register {}
