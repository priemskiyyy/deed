/**
 * What a button has to know.
 *
 * - `ready`: pressing it does something.
 * - `incomplete`: something of the input is missing, or wrong.
 * - `denied`: not this person. `why` says it.
 * - `unfit`: not this thing, or not now. `why` says it.
 * - `unclear`: nobody knows yet, because a rule answered `unknown`. It is no no.
 * - `absent`: whoever does it is not on the screen.
 *
 * @example
 * ```ts
 * const { state, why } = deed.do.notes.archive.look({ note });
 * ```
 */
export type Look = {
  /** It runs already for this very thing. Pressing it again joins in. */
  isRunning: boolean;
} & (
  | { state: "ready"; why: null }
  | { state: "incomplete"; why: null }
  | { state: "denied"; why: string }
  | { state: "unfit"; why: string }
  | { state: "unclear"; why: string }
  | { state: "absent"; why: null }
);
