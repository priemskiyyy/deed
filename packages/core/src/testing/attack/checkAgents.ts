import { tellInput } from "src/agents/tellInput";
import { tellSchema } from "src/agents/tellSchema";
import { isRecord } from "src/internal/isRecord";
import { nameForAgents } from "src/rules/nameForAgents";
import { listOpenParts } from "src/testing/attack/listOpenParts";
import type { ObjectSchema } from "src/types/agents/ObjectSchema";
import type { AnyAction } from "src/types/AnyAction";
import type { Entry } from "src/types/Entry";

const cannotTell = (id: string, side: string, error: unknown) =>
  `No agent sees "${id}", because its ${side} cannot be written as JSON Schema: ${String(error)}`;

const checkFields = (
  id: string,
  { properties, anyOf, oneOf, allOf }: ObjectSchema,
) => {
  const name = nameForAgents(id);

  const found = Object.entries(properties ?? {}).flatMap(
    ([field, schema]: [string, unknown]) => {
      if (isRecord(schema) && schema["description"] === undefined) {
        return [`"${name}" does not say to an agent what "${field}" is.`];
      }

      return [];
    },
  );

  if ([anyOf, oneOf, allOf].some((shapes) => shapes !== undefined)) {
    found.push(
      `"${name}" asks an agent for one of several shapes, and Claude and OpenAI refuse the whole list because of it. Ask for one object, with the shapes in a field of it.`,
    );
  }

  return found;
};

const checkOutput = (id: string, { kind, output }: AnyAction) => {
  if (output === undefined) {
    if (kind !== "read") {
      return [];
    }

    return [
      `"${id}" is there to be read, and has no output. An agent hears only that it is done.`,
    ];
  }

  const told = tellSchema(output, "output");

  if (!told.isTold) {
    return [cannotTell(id, "output", told.error)];
  }

  return listOpenParts(told.schema).map(
    (path) =>
      `The output of "${id}" does not say what "${path}" is. An agent hears a text or a number that is there, and nothing at all when it is an object. ArkType writes a date like that too, and that one is heard.`,
  );
};

/** What agents see, and what they may hear. */
export const checkAgents = (entries: Entry[]) =>
  entries.flatMap(({ id, action }) => {
    const { describe } = action;

    if (describe === undefined) {
      return [];
    }

    const found = checkOutput(id, action);
    const input = tellInput(action.input);

    if (describe.trim().split(/\s+/).length < 3) {
      found.unshift(`"${id}" says too little to an agent: "${describe}".`);
    }

    if (!input.isTold) {
      return [...found, cannotTell(id, "input", input.error)];
    }

    return [...found, ...checkFields(id, input.schema)];
  });
