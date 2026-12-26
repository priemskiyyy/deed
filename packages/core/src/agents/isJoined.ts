import { isDescribed } from "src/agents/isDescribed";
import type { JsonSchema } from "src/types/agents/JsonSchema";

/** Whether an object may be two that Zod has written as one, and one of them lets everything through. Then it says nothing about the rest, or only what the other one says, and there may be more in its fields than it names. */
export const isJoined = ({ properties, additionalProperties }: JsonSchema) =>
  properties !== undefined &&
  (additionalProperties === undefined || isDescribed(additionalProperties));
