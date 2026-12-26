import { isRecord } from "src/internal/isRecord";
import type { JsonSchema } from "src/types/agents/JsonSchema";

/** Every field that a schema names, with the way to it: `notes[].id`. */
export const listNames = (schema: JsonSchema) => {
  const visit = (part: unknown, path: string): string[] => {
    if (!isRecord(part)) {
      return [];
    }

    const { properties, additionalProperties, $defs } = part;
    const { items, prefixItems, allOf, anyOf, oneOf } = part;

    const visitEach = (named: unknown, before: string) =>
      Object.entries(named ?? {}).flatMap(([name, one]: [string, unknown]) => [
        `${before}${name}`,
        ...visit(one, `${before}${name}`),
      ]);

    const start = path === "" ? "" : `${path}.`;

    return [
      ...visitEach(properties, start),
      ...visitEach($defs, "#"),
      ...visit(additionalProperties, `${start}*`),
      ...[items, prefixItems].flat().flatMap((one) => visit(one, `${path}[]`)),
      ...[allOf, anyOf, oneOf].flat().flatMap((one) => visit(one, path)),
    ];
  };

  return new Set(visit(schema, ""));
};
