import type { Look } from "src/types/Look";
import type { Outcome } from "src/types/Outcome";

/**
 * A row of the menu, or a shortcut.
 *
 * @example
 * ```tsx
 * const Row = ({ title, state, run }: Offer) => (
 *   <button disabled={state !== "ready"} onClick={run}>{title}</button>
 * );
 * ```
 */
export type Offer<Id extends string = string, Icon = unknown> = Look & {
  /** Unlike all others, also when one action has a row for each choice. */
  id: string;
  action: Id;
  group: string;
  title: string;
  /** `null` without a key, and for a choice. */
  keys: string | null;
  icon: Icon | undefined;
  keywords: string[];
  run: () => Promise<Outcome>;
};
