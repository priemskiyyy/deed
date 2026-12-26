import type { Confirm } from "src/types/Confirm";

/**
 * How an agent uses a tool this one time.
 *
 * @example
 * ```ts
 * const call: Call = { signal, confirm: ({ title }) => ask(title) };
 * ```
 */
export type Call = {
  /** Aborted when the agent gives up. It takes its question along. */
  signal?: AbortSignal | undefined;
  /** Asks the person for this one call, instead of the screen or `confirm` of the Deed. Never answer for them: whatever this says counts as their word. */
  confirm?: Confirm | undefined;
};
