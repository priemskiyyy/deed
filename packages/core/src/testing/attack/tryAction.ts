import { answerYes } from "src/testing/attack/answerYes";
import { checkResult } from "src/testing/attack/checkResult";
import { readState } from "src/testing/readState";
import type { Entry } from "src/types/Entry";
import type { Outcome } from "src/types/Outcome";
import type { AnyApp } from "src/types/testing/AnyApp";

type Tried = {
  outcome: Outcome | { status: "unknown" };
  /** What is not as it says it is. */
  found: string[];
};

/** Does one action while nothing else happens, and takes it back. */
export const tryAction = async (
  app: AnyApp,
  entry: Entry,
  input: unknown,
  mayFail: (error: unknown) => boolean = () => false,
): Promise<Tried> => {
  const { id, action } = entry;
  const before = readState(app);
  const stop = answerYes(app.deed);
  const outcome = await app.deed.run(id, input, { from: "test" });

  stop();

  if (outcome.status !== "done") {
    return { outcome, found: [] };
  }

  const found = checkResult(entry, outcome.result);

  if (action.kind === "read" && readState(app) !== before) {
    found.unshift(`"${id}" says that it only reads, and it changes something.`);
  }

  const undone = await outcome.undo?.();

  if (undone?.status === "failed" && !mayFail(undone.error)) {
    found.push(`The undo of "${id}" fails: ${String(undone.error)}.`);
  }

  if (undone?.status === "done" && readState(app) !== before) {
    found.push(`The undo of "${id}" does not bring everything back.`);
  }

  return { outcome, found };
};
