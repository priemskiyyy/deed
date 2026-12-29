import { readResult } from "src/agents/readResult";
import { readSelected } from "src/agents/readSelected";
import { assertUnreachable } from "src/internal/assertUnreachable";
import { report } from "src/internal/report";
import type { Known } from "src/types/agents/Known";
import type { Said } from "src/types/agents/Said";
import type { AnyAction } from "src/types/AnyAction";
import type { AnyDeed } from "src/types/AnyDeed";
import type { Outcome } from "src/types/Outcome";

const sayResult = (
  deed: AnyDeed,
  { output }: AnyAction,
  result: unknown,
): Said => {
  if (output === undefined) {
    return { status: "done" };
  }

  const heard = readResult(output, result);

  if (!heard.isHeard) {
    report(deed.options, heard.error);
  }

  // It is done, also when nobody can say what came of it. Doing it again would be worse than hearing nothing.
  if (!heard.isHeard || heard.result === undefined) {
    return { status: "done" };
  }

  return { status: "done", result: heard.result };
};

/** What an agent hears of an outcome. */
export const say = (
  deed: AnyDeed,
  { action, known }: { action: AnyAction; known: Known },
  outcome: Outcome | { status: "unknown" },
): Said => {
  if (outcome.status === "done") {
    return sayResult(deed, action, outcome.result);
  }

  if (outcome.status === "invalid") {
    const { status, issues } = outcome;

    const selected = readSelected(deed, {
      input: action.input,
      known,
    });

    if (Object.keys(selected).length === 0) {
      return { status, issues };
    }

    return { status, issues, selected };
  }

  if (
    outcome.status === "denied" ||
    outcome.status === "unfit" ||
    outcome.status === "unclear"
  ) {
    return { status: outcome.status, why: outcome.why };
  }

  if (outcome.status === "refused") {
    return {
      status: "refused",
      why: "Nobody said yes to it. Do not try again.",
    };
  }

  if (
    outcome.status === "failed" ||
    outcome.status === "absent" ||
    outcome.status === "unknown"
  ) {
    // What broke is not for them.
    return { status: outcome.status };
  }

  return assertUnreachable(outcome);
};
