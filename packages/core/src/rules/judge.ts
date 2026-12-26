import { assertUnreachable } from "src/internal/assertUnreachable";
import type { Judged } from "src/types/internal/Judged";
import type { Verdict } from "src/types/internal/Verdict";
import type { May } from "src/types/May";

/** For people and for agents. What really broke goes to `onError`. */
const BROKEN = "Something went wrong";

/** Whether something can be done now. A rule that breaks says no. */
export const judge = ({
  action,
  person,
  run,
  read,
  report,
}: Judged): Verdict => {
  const ask = (rule: () => May) => {
    try {
      return rule();
    } catch (error) {
      report(error);

      return BROKEN;
    }
  };

  if (!person.isKnown) {
    return { state: "denied", why: BROKEN };
  }

  const { who } = person;

  const may = ask(() => {
    if (action.can === undefined) {
      return true;
    }

    return action.can(who);
  });

  if (may !== true) {
    return { state: "denied", why: may };
  }

  if (run === undefined) {
    return { state: "absent" };
  }

  if (read.status === "wrong") {
    return { state: "incomplete", issues: read.issues };
  }

  // A button cannot wait either, and whoever wrote the schema hears about it.
  if (read.status === "broken" || read.status === "waiting") {
    report(read.error);

    return { state: "unfit", why: BROKEN };
  }

  if (read.status !== "right") {
    return assertUnreachable(read);
  }

  const { value: input } = read;

  const fits = ask(() => {
    if (action.when === undefined) {
      return true;
    }

    return action.when(input, who);
  });

  if (fits !== true) {
    return { state: "unfit", why: fits };
  }

  return { state: "ready", who, input, run };
};
