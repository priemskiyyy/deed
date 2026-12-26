import type { LookOf, Outcome, ResultOf } from "@priemskiyyy/deed";

/**
 * Everything that a button needs, as `useAction` gives it.
 *
 * @example
 * ```tsx
 * const Archive = ({ title, run }: ButtonOf<typeof notes.archive>) => (
 *   <Button onPress={run}>{title}</Button>
 * );
 * ```
 */
export type ButtonOf<One> = LookOf<One> & {
  /** Takes nothing, so that the event of a click is not taken for an input. */
  run: () => Promise<Outcome<ResultOf<One>>>;
};
