import type { Outcome } from "@priemskiyyy/deed";
import { match } from "ts-pattern";

/** What a person reads after something came from outside. `null` where the screen says it already. */
export const describeOutcome = (outcome: Outcome | { status: "unknown" }) =>
  match(outcome)
    .with({ status: "done" }, { status: "refused" }, () => null)
    .with(
      { status: "denied" },
      { status: "unfit" },
      { status: "unclear" },
      ({ why }) => why,
    )
    .with(
      { status: "invalid" },
      { status: "unknown" },
      { status: "absent" },
      () => "This link does not work here.",
    )
    .with({ status: "failed" }, () => "That went wrong. Try it again.")
    .exhaustive();
