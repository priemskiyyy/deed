import { isRecord } from "src/internal/isRecord";
import { findPart } from "src/rules/findPart";
import { listEntries } from "src/rules/listEntries";

/** The fields that a JSON Schema names, also the ones of only one of several shapes. */
export const collectFields = (root: unknown) => {
  const seen = new Set<unknown>();

  const visit = (part: unknown): [name: string, schema: unknown][] => {
    if (!isRecord(part) || seen.has(part)) {
      return [];
    }

    seen.add(part);

    const { $ref, properties, allOf, anyOf, oneOf } = part;

    return [
      ...listEntries(properties ?? {}),
      ...[findPart(root, $ref), allOf, anyOf, oneOf].flat().flatMap(visit),
    ];
  };

  return visit(root);
};
