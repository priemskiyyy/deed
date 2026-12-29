import { assertUnreachable } from "src/internal/assertUnreachable";
import type { Decision } from "src/types/Decision";
import type { Judged } from "src/types/internal/Judged";
import type { Verdict } from "src/types/internal/Verdict";
import type { May } from "src/types/May";

/** For people and for agents. What really broke goes to `onError`. */
const BROKEN = "Something went wrong";

type Refusal = Exclude<Decision["status"], "yes">;
type Answer = { is: "yes" } | { is: Refusal; why: string };
type States = Record<Refusal, Verdict["state"]>;

/** What `can` said about the person, and `when` about the thing. */
const PERSON = { no: "denied", unknown: "unclear" } satisfies States;
const THING = { no: "unfit", unknown: "unclear" } satisfies States;

/** Whether something can be done now. A rule that breaks says no. */
export const judge = ({
  action,
  person,
  run,
  read,
  explain,
  report,
}: Judged): Verdict => {
  // Without its words an answer is still the same answer.
  const findWords = (reason: Decision) => {
    try {
      return explain(reason);
    } catch (error) {
      report(error);

      return BROKEN;
    }
  };

  const readMay = (may: May<Decision>): Answer => {
    if (may === true) {
      return { is: "yes" };
    }

    if (typeof may === "string") {
      return { is: "no", why: may };
    }

    if (may.status === "yes") {
      return { is: "yes" };
    }

    if (may.status === "no" || may.status === "unknown") {
      return { is: may.status, why: findWords(may) };
    }

    return assertUnreachable(may.status);
  };

  const ask = (rule: () => May<Decision>): Answer => {
    try {
      return readMay(rule());
    } catch (error) {
      report(error);

      return { is: "no", why: BROKEN };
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

  if (may.is !== "yes") {
    return { state: PERSON[may.is], why: may.why };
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

  if (fits.is !== "yes") {
    return { state: THING[fits.is], why: fits.why };
  }

  return { state: "ready", who, input, run };
};
