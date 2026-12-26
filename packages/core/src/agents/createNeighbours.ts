import { followRef } from "src/agents/followRef";
import { mayBring } from "src/agents/mayBring";
import { readParts } from "src/agents/readParts";
import { isRecord } from "src/internal/isRecord";
import type { Field } from "src/types/agents/Field";
import type { JsonSchema } from "src/types/agents/JsonSchema";

/** Reads what stands beside a part and speaks about the very same value, as the sides of an `allOf` do. */
export const createNeighbours = (root: JsonSchema) => {
  /** Whether it is so for a part, or for one that it refers to for the same value. */
  const isSomewhere = (
    part: unknown,
    isSo: (one: JsonSchema) => boolean,
  ): boolean => {
    // It is `true`. A `false` lets nobody through, and then nobody asks.
    if (!isRecord(part)) {
      return isSo({});
    }

    const { $ref, allOf, anyOf, oneOf } = part;

    return (
      isSo(part) ||
      ($ref !== undefined && isSomewhere(followRef($ref, root), isSo)) ||
      [allOf, anyOf, oneOf]
        .flatMap(readParts)
        .some((one) => isSomewhere(one, isSo))
    );
  };

  /** Whether a field of this value may be there because of somebody beside it. */
  return (part: unknown, field: Field) =>
    isSomewhere(part, (one) => mayBring(one, field));
};
