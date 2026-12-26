import { tellSchema } from "src/agents/tellSchema";
import type { ObjectSchema } from "src/types/agents/ObjectSchema";
import type { Told } from "src/types/internal/Told";
import type { Schema } from "src/types/Schema";

const NOTHING: ObjectSchema = {
  type: "object",
  properties: {},
  additionalProperties: false,
};

/** What an agent has to send. */
export const tellInput = (input: Schema | undefined): Told<ObjectSchema> => {
  if (input === undefined) {
    return { isTold: true, schema: NOTHING, known: { root: NOTHING } };
  }

  const told = tellSchema(input, "input");

  if (!told.isTold) {
    return told;
  }

  const { type = "object", ...rest } = told.schema;

  if (type !== "object") {
    return {
      isTold: false,
      error: new Error(
        `An agent sends an object, and this input is ${JSON.stringify(type)}.`,
      ),
    };
  }

  // One of several shapes does not say by itself that it is an object.
  return { isTold: true, schema: { type, ...rest }, known: told.known };
};
