import { LIBRARIES } from "src/agents/known/LIBRARIES";
import { SILENT } from "src/agents/known/SILENT";
import type { JsonSchema } from "src/types/agents/JsonSchema";
import type { Known } from "src/types/agents/Known";
import type { Side } from "src/types/agents/Side";
import type { Told } from "src/types/internal/Told";
import type { Schema } from "src/types/Schema";

/** A schema does not change, and a server has a new Deed for each request. */
const all: { [Name in Side]: WeakMap<Schema, Told> } = {
  input: new WeakMap(),
  output: new WeakMap(),
};

const write = (
  schema: Schema,
  side: Side,
  libraryOptions?: { [option: string]: unknown },
): JsonSchema => {
  const { $schema: _, ...rest } = schema["~standard"].jsonSchema[side]({
    target: "draft-2020-12",
    libraryOptions,
  });

  return rest;
};

/** What Deed itself knows, which is more than JSON Schema has words for. */
const know = (schema: Schema, side: Side, written: JsonSchema): Known => {
  const { [schema["~standard"].vendor]: ask } = LIBRARIES;

  if (ask === undefined) {
    return { root: written };
  }

  try {
    return ask({
      schema,
      side,
      write: (one, libraryOptions) => write(one, side, libraryOptions),
    });
  } catch {
    // An ArkType that was compiled ahead takes no options.
    return { root: written, library: SILENT };
  }
};

const convert = (schema: Schema, side: Side): Told => {
  try {
    const written = write(schema, side);

    return {
      isTold: true,
      schema: written,
      known: know(schema, side, written),
    };
  } catch (error) {
    return { isTold: false, error };
  }
};

/** Writes a schema for an agent. A date, a file or a function has no word in JSON Schema, so it may say why not. */
export const tellSchema = (schema: Schema, side: Side) => {
  const told = all[side].get(schema) ?? convert(schema, side);

  all[side].set(schema, told);

  return told;
};
