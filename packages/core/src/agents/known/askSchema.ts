import { isKept } from "src/agents/known/isKept";
import { readValue } from "src/rules/readValue";
import type { Answer } from "src/types/agents/Answer";
import type { Schema } from "src/types/Schema";

/** Asks a schema of a library about a value, and never throws. */
export const askSchema = (schema: Schema, value: unknown): Answer => {
  const read = readValue(schema, value);

  if (read.status === "wrong") {
    return "refuses";
  }

  // It wants more time, or it throws.
  if (read.status !== "right") {
    return "unclear";
  }

  if (isKept(value, read.value)) {
    return "takes";
  }

  return "changes";
};
