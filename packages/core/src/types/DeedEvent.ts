import type { Outcome } from "src/types/Outcome";
import type { Undone } from "src/types/Undone";

/**
 * What happened, for a log or for analytics. Look at the input before you write it down.
 *
 * @example
 * ```ts
 * const onEvent = ({ action, from, outcome }: DeedEvent) => {
 *   trace.track("action", { action, from, status: outcome.status });
 * };
 * ```
 */
export type DeedEvent<Id extends string = string, Who = unknown> = {
  action: Id;
  /** Whoever it was when it began. */
  who: Who;
  /** As the schema made it, or as it came when it does not fit. */
  input: unknown;
} & (
  | { type: "run"; from: string; outcome: Outcome }
  | { type: "undo"; from: "undo"; outcome: Undone }
);
