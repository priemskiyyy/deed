import { hasFields } from "src/agents/hasFields";
import { hidesItems } from "src/agents/hidesItems";
import { isDescribed } from "src/agents/isDescribed";
import { readParts } from "src/agents/readParts";
import { isRecord } from "src/internal/isRecord";
import type { JsonSchema } from "src/types/agents/JsonSchema";

const isOpen = (part: JsonSchema) => {
  if (!isDescribed(part)) {
    return true;
  }

  const { type, patternProperties, additionalProperties } = part;

  return (
    type === "object" &&
    !hasFields(part) &&
    patternProperties === undefined &&
    (additionalProperties === undefined || additionalProperties === true)
  );
};

/** Whether nobody knows what is in a list. */
const hasOpenItems = (part: JsonSchema) => {
  const { type, items, prefixItems, maxItems } = part;

  if (type !== "array" || items !== undefined || maxItems === 0) {
    return false;
  }

  return prefixItems === undefined || hidesItems([part]);
};

/** Where a schema lets anything out: `notes[].meta`. */
export const listOpenParts = (root: JsonSchema) => {
  /** They speak together, so it is enough when one of them says what is in it. */
  const visitSides = (sides: unknown[], path: string) => {
    const saying = sides.filter(
      (side) => side !== true && !(isRecord(side) && isOpen(side)),
    );

    if (saying.length === 0) {
      return [path];
    }

    return saying.flatMap((side) => visit(side, path));
  };

  const visit = (part: unknown, path: string): string[] => {
    if (part === true) {
      return [path];
    }

    if (!isRecord(part)) {
      return [];
    }

    const { allOf, ...own } = part;

    if (allOf !== undefined) {
      return visitSides([own, ...readParts(allOf)], path);
    }

    if (isOpen(part)) {
      return [path];
    }

    const { properties, patternProperties, additionalProperties, $defs } = part;
    const { items, prefixItems, anyOf, oneOf } = part;

    const visitEach = (named: unknown) =>
      Object.entries(named ?? {}).flatMap(([name, one]: [string, unknown]) =>
        visit(one, `${path}.${name}`),
      );

    return [
      ...visitEach(properties),
      ...visitEach(patternProperties),
      ...visitEach($defs),
      // What follows after named fields never goes out, unless it is described.
      ...(!hasFields(part) || isDescribed(additionalProperties)
        ? visit(additionalProperties, `${path}.*`)
        : []),
      ...(hasOpenItems(part) ? [`${path}[]`] : []),
      ...visit(items, `${path}[]`),
      ...readParts(prefixItems).flatMap((one) => visit(one, `${path}[]`)),
      ...[anyOf, oneOf].flat().flatMap((one) => visit(one, path)),
    ];
  };

  return Array.from(new Set(visit(root, "result")));
};
