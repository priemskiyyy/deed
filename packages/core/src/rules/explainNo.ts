import { assertUnreachable } from "src/internal/assertUnreachable";
import type { Verdict } from "src/types/internal/Verdict";
import type { Outcome } from "src/types/Outcome";

/** The answer for somebody who runs what cannot be done now. */
export const explainNo = (
  verdict: Exclude<Verdict, { state: "ready" }>,
): Outcome => {
  if (verdict.state === "incomplete") {
    return { status: "invalid", issues: verdict.issues };
  }

  if (
    verdict.state === "denied" ||
    verdict.state === "unfit" ||
    verdict.state === "unclear"
  ) {
    return { status: verdict.state, why: verdict.why };
  }

  if (verdict.state === "absent") {
    return { status: "absent" };
  }

  return assertUnreachable(verdict);
};
