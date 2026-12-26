import { mapParts } from "src/agents/mapParts";
import { isRecord } from "src/internal/isRecord";
import type { JsonSchema } from "src/types/agents/JsonSchema";
import type { ObjectSchema } from "src/types/agents/ObjectSchema";

const moveRef = (part: JsonSchema): JsonSchema => {
  const { $ref } = part;

  if (
    typeof $ref !== "string" ||
    !$ref.startsWith("#") ||
    $ref.startsWith("#/$defs/")
  ) {
    return part;
  }

  return { ...part, $ref: `#/properties/result${$ref.slice(1)}` };
};

/** The schema of a whole answer around the one of its result. Whatever the result refers to moves along with it. */
export const tellAnswer = ({ $defs, ...result }: JsonSchema): ObjectSchema => {
  const answer: ObjectSchema = {
    type: "object",
    properties: {
      status: { type: "string" },
      result: mapParts(result, moveRef),
      why: { type: "string" },
    },
    required: ["status"],
  };

  if (!isRecord($defs)) {
    return answer;
  }

  const { $defs: moved } = mapParts({ $defs }, moveRef);

  return { ...answer, $defs: moved };
};
