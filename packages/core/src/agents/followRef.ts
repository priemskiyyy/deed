import { isRecord } from "src/internal/isRecord";
import { findPart } from "src/rules/findPart";
import type { JsonSchema } from "src/types/agents/JsonSchema";

/** What a part of a schema refers to. Throws where nobody finds it, because then nobody knows what it names. */
export const followRef = ($ref: unknown, root: JsonSchema) => {
  const part = findPart(root, $ref);

  if (!isRecord(part)) {
    throw new Error(`Nobody finds ${JSON.stringify($ref)} in this schema.`);
  }

  return part;
};
