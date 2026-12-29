/**
 * What is wrong with an app, as Deed sees it.
 *
 * - `WRONG_LIST`: the list of actions cannot work as it is written. It is thrown where the Deed is made. When a rule answers with a decision and there is no `explain`, `onError` hears it.
 * - `NOBODY_TO_ASK`: something needs a yes, and nobody draws the question. The answer was no.
 * - `SCHEMA_WAITS`: a schema answers with a promise, and a button has to know at once.
 * - `NOT_TELLABLE`: a schema cannot be written as JSON Schema, so no agent sees the action.
 * - `RESULT_UNFIT`: a result does not fit its `output`, so the agent heard only that it is done.
 * - `SOMEBODY_ELSE`: `reset()` was called since, and nobody takes back what somebody else did.
 * - `NO_PROVIDER`: a hook was called outside the `DeedProvider`.
 *
 * @example
 * ```ts
 * const code: DeedErrorCode = "NOBODY_TO_ASK";
 * ```
 */
export type DeedErrorCode =
  | "WRONG_LIST"
  | "NOBODY_TO_ASK"
  | "SCHEMA_WAITS"
  | "NOT_TELLABLE"
  | "RESULT_UNFIT"
  | "SOMEBODY_ELSE"
  | "NO_PROVIDER";
