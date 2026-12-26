import { followRef } from "src/agents/followRef";
import { NOTE } from "src/agents/known/NOTE";
import { listInside } from "src/agents/listInside";
import type { JsonSchema } from "src/types/agents/JsonSchema";

/** Whether anything in a part refuses a field only because of its name. A library may forgive that when somebody beside it names the field. */
export const isStrict = (
  part: JsonSchema,
  root: JsonSchema,
  seen: Set<JsonSchema> = new Set(),
): boolean => {
  if (seen.has(part)) {
    return false;
  }

  seen.add(part);

  const { $ref, propertyNames, additionalProperties } = part;

  return (
    additionalProperties === false ||
    propertyNames !== undefined ||
    part[NOTE.closed] === true ||
    ($ref !== undefined && isStrict(followRef($ref, root), root, seen)) ||
    listInside(part).some((one) => isStrict(one, root, seen))
  );
};
