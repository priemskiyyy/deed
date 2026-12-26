import { tellInput } from "src/agents/tellInput";
import { tellSchema } from "src/agents/tellSchema";
import type { JsonSchema } from "src/types/agents/JsonSchema";
import type { AnyAction } from "src/types/AnyAction";
import type { AnyDeed } from "src/types/AnyDeed";
import type { Told } from "src/types/internal/Told";
import type { Schema } from "src/types/Schema";
import type { Outline } from "src/types/testing/Outline";

/** No agent sees an action whose schema has no words. That is worth a line too. */
const readSchema = (told: Told): JsonSchema => {
  if (told.isTold) {
    return told.schema;
  }

  return { $comment: "It cannot be written as JSON Schema." };
};

const readOutput = (output: Schema | undefined) => {
  if (output === undefined) {
    return {};
  }

  return { output: readSchema(tellSchema(output, "output")) };
};

const readAgents = ({
  describe,
  isUntrusted = false,
  input,
  output,
}: AnyAction) => {
  if (describe === undefined) {
    return {};
  }

  return {
    agents: {
      describe,
      isUntrusted,
      input: readSchema(tellInput(input)),
      ...readOutput(output),
    },
  };
};

/**
 * Writes down everything that an app can do, and all that agents see and hear of it. Keep it next to the code, and whoever reviews a change sees what an agent may do from now on.
 *
 * @example
 * ```ts
 * expect(outline(deed)).toMatchSnapshot();
 * ```
 */
export const outline = (deed: AnyDeed): Outline =>
  Object.fromEntries(
    deed.known().map(({ id, action }) => {
      const { title, keys, kind = "change", undo } = action;

      return [
        id,
        {
          ...(title !== undefined && { title: title() }),
          ...(keys !== undefined && { keys }),
          kind,
          canUndo: undo !== undefined,
          ...readAgents(action),
        },
      ];
    }),
  );
