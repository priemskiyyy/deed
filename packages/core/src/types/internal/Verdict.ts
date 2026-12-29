import type { Context } from "src/types/Context";

/** Whether something can be done now, with all that is needed to do it. */
export type Verdict =
  | {
      state: "ready";
      who: unknown;
      input: unknown;
      run: (input: unknown, context: Context) => unknown;
    }
  | { state: "incomplete"; issues: string[] }
  | { state: "denied"; why: string }
  | { state: "unfit"; why: string }
  | { state: "unclear"; why: string }
  | { state: "absent" };
