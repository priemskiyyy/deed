import type { Outcome } from "src/types/Outcome";

/** Why something was not done, in words for whoever wrote it. */
export const explainOutcome = (outcome: Outcome | { status: "unknown" }) => {
  if ("why" in outcome) {
    return `${outcome.status}, ${outcome.why}`;
  }

  if ("error" in outcome) {
    return `${outcome.status}, ${String(outcome.error)}`;
  }

  if ("issues" in outcome) {
    return `${outcome.status}, ${outcome.issues.join(", ")}`;
  }

  return outcome.status;
};
