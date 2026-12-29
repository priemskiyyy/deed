import type { Undone } from "src/types/Undone";

/**
 * What came of an action. It is always one of these, and never thrown.
 *
 * @example
 * ```ts
 * match(await deed.do.notes.archive({ note }))
 *   .with({ status: "done" }, () => close())
 *   .with({ status: "denied" }, { status: "unfit" }, { status: "unclear" }, ({ why }) => say(why))
 *   .with({ status: "failed" }, () => showTryAgain())
 *   .with({ status: "invalid" }, { status: "refused" }, { status: "absent" }, () => {})
 *   .exhaustive();
 * ```
 */
export type Outcome<Result = unknown> =
  | {
      status: "done";
      result: Result;
      /** `null` where nothing can be taken back. */
      undo: (() => Promise<Undone>) | null;
    }
  /** The input does not fit. */
  | { status: "invalid"; issues: string[] }
  /** Not this person. */
  | { status: "denied"; why: string }
  /** Not this thing, or not now. */
  | { status: "unfit"; why: string }
  /** Nobody knows yet whether it may be done, so it was not. */
  | { status: "unclear"; why: string }
  /** A person was asked and said no, or nobody could be asked. */
  | { status: "refused" }
  /** Whoever does it is not on the screen. */
  | { status: "absent" }
  | { status: "failed"; error: unknown };
