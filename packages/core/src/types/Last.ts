import type { Undone } from "src/types/Undone";

/**
 * The last thing that can be taken back, also what an agent did.
 *
 * @example
 * ```tsx
 * const Undo = ({ title, undo }: Last) => (
 *   <button onClick={undo}>{`Undo: ${title}`}</button>
 * );
 * ```
 */
export type Last<Id extends string = string> = {
  action: Id;
  title: string;
  /** Takes back this very thing, also when something else is the last by now. */
  undo: () => Promise<Undone>;
};
