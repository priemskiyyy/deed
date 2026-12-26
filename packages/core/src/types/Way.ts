import type { Confirm } from "src/types/Confirm";

/**
 * How an action is run by its name.
 *
 * @example
 * ```ts
 * const way: Way = { from: "siri", isAsked: true };
 * ```
 */
export type Way = {
  /** Who wants it. A person reads it in the question, and your log keeps it. */
  from: string;
  /** Aborted when whoever wants it gives up. */
  signal?: AbortSignal | undefined;
  /** A person says yes first, also when it is no more than a change. For whatever comes from outside, such as a link. */
  isAsked?: boolean;
  /** Answers for this one, instead of the screen. For whoever brings the yes of a person along, such as a client of MCP. */
  confirm?: Confirm | undefined;
};
