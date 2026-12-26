import { isDescribed } from "src/agents/isDescribed";
import { letsMoreThrough } from "src/agents/letsMoreThrough";
import { listNaming } from "src/agents/listNaming";
import type { Field } from "src/types/agents/Field";
import type { JsonSchema } from "src/types/agents/JsonSchema";

/** Whether a field of this value may be there because of a part itself, which names it, describes all that nobody names, or lets everything through. */
export const mayBring = (part: JsonSchema, { name, value }: Field) =>
  listNaming(part, name).length > 0 ||
  isDescribed(part["additionalProperties"]) ||
  letsMoreThrough(value, part);
