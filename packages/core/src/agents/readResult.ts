import { createCut } from "src/agents/createCut";
import { readJson } from "src/agents/readJson";
import { tellSchema } from "src/agents/tellSchema";
import { DeedError } from "src/DeedError";
import { readValue } from "src/rules/readValue";
import type { Json } from "src/types/agents/Json";
import type { Schema } from "src/types/Schema";

type Heard =
  | { isHeard: true; result: Json | undefined }
  | { isHeard: false; error: DeedError };

const refuse = (why: string, cause?: unknown): Heard => ({
  isHeard: false,
  error: new DeedError({
    code: "RESULT_UNFIT",
    message: `a result does not fit its output. ${why}`,
    cause,
  }),
});

/** `JSON` and `createCut` say it in words. A `toJSON` of the app may throw anything. */
const readReason = (error: unknown) => {
  if (error instanceof Error) {
    return error.message;
  }

  return "It cannot be written as JSON.";
};

const write = (value: unknown, output: Schema) => {
  const told = tellSchema(output, "output");

  if (!told.isTold) {
    throw told.error;
  }

  const found = readJson(value);

  if (found === undefined) {
    return undefined;
  }

  return createCut(told.known)(found, [told.known.root]);
};

/** What of a result an agent may hear: only what `output` names. Of a result that does not fit, nothing at all. */
export const readResult = (output: Schema, result: unknown): Heard => {
  const read = readValue(output, result);

  if (read.status === "wrong") {
    return refuse(read.issues.join(", "));
  }

  if (read.status !== "right") {
    return refuse("The schema itself broke.", read.error);
  }

  try {
    return { isHeard: true, result: write(read.value, output) };
  } catch (error) {
    return refuse(readReason(error), error);
  }
};
