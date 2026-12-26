import { readResult } from "src/agents/readResult";
import { readValue } from "src/rules/readValue";
import type { Entry } from "src/types/Entry";

/** Whether an agent can hear what came of it. */
export const checkResult = ({ id, action }: Entry, result: unknown) => {
  const { output } = action;

  if (output === undefined) {
    return [];
  }

  const read = readValue(output, result);

  if (read.status === "wrong") {
    return [
      `The result of "${id}" does not fit its output: ${read.issues.join(", ")}.`,
    ];
  }

  const heard = readResult(output, result);

  if (heard.isHeard) {
    return [];
  }

  return [
    `An agent cannot hear the result of "${id}": ${String(heard.error.cause)}.`,
  ];
};
