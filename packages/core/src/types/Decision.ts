/**
 * What a rule can answer instead of `true` or words: the decision of whoever knows the rights. Every answer of `@priemskiyyy/grant` is one. `unknown` says that nobody knows yet, and that is not a no.
 *
 * @example
 * ```ts
 * const canClose = ({ rights }: Person): May<Decision> => {
 *   if (rights === null) {
 *     return { status: "unknown" };
 *   }
 *
 *   return rights.ticket.close.ever();
 * };
 * ```
 */
export type Decision = { status: "yes" | "no" | "unknown" };
