import { DeedError } from "src/DeedError";
import type { Read } from "src/types/internal/Read";
import type { Issue } from "src/types/Issue";
import type { Schema } from "src/types/Schema";

/** ArkType writes what a check threw into its message. An error may have other words for a text than for itself. */
const isSaid = (cause: unknown, message: string) => {
  try {
    return (
      message.includes(String(cause)) ||
      (cause instanceof Error && message.includes(cause.message))
    );
  } catch {
    return true;
  }
};

/** What broke is for nobody who reads this. */
const readMessage = ({ message, cause }: Issue) => {
  if (cause !== undefined && isSaid(cause, message)) {
    return "It does not fit";
  }

  return message;
};

const readSteps = ({ path = [] }: Issue) =>
  Array.from(path, (step) => {
    if (typeof step === "object") {
      return String(step.key);
    }

    return String(step);
  });

const describe = (issue: Issue) => {
  const message = readMessage(issue);
  const steps = readSteps(issue);

  if (steps.length === 0) {
    return message;
  }

  return `${steps.join(".")}: ${message}`;
};

/** Effect catches what a check throws, and hands it on as an issue that is about nothing. */
const findBreak = ({ "~standard": { vendor } }: Schema, issues: Issue[]) => {
  if (vendor !== "effect") {
    return undefined;
  }

  return issues.find((issue) => !("path" in issue));
};

/** They answered at once before, so they do not wait. A promise from one of them says that it broke. */
const answering = new WeakSet<Schema>();

/**
 * Reads a value with a schema, and never throws. An action without a schema needs nothing, and gets nothing.
 */
export const readValue = (schema: Schema | undefined, value: unknown): Read => {
  if (schema === undefined) {
    return { status: "right", value: {} };
  }

  try {
    const answer = schema["~standard"].validate(value);

    if (answer instanceof Promise) {
      answer.catch(() => {
        // Nobody waits for it, and what it is worth is said below.
      });

      return {
        status: answering.has(schema) ? "broken" : "waiting",
        error: new DeedError({
          code: "SCHEMA_WAITS",
          message:
            "a schema that waits cannot be used. A button has to know at once whether it can be pressed. Zod waits too where a check of yours throws.",
        }),
      };
    }

    answering.add(schema);

    if (answer.issues === undefined) {
      return { status: "right", value: answer.value };
    }

    const issues = Array.from(answer.issues);
    const broken = findBreak(schema, issues);

    if (broken !== undefined) {
      return { status: "broken", error: new Error(broken.message) };
    }

    return {
      status: "wrong",
      issues: issues.map(describe),
      fields: issues.flatMap((issue) => readSteps(issue).slice(0, 1)),
    };
  } catch (error) {
    return { status: "broken", error };
  }
};
