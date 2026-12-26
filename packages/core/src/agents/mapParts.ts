import { KEYWORDS } from "src/agents/KEYWORDS";
import { isRecord } from "src/internal/isRecord";
import { listEntries } from "src/rules/listEntries";
import type { JsonSchema } from "src/types/agents/JsonSchema";

type Change = (part: JsonSchema) => JsonSchema;

const mapInside = (value: unknown, change: Change): unknown => {
  if (Array.isArray(value)) {
    return value.map((one: unknown) => mapInside(one, change));
  }

  if (!isRecord(value)) {
    return value;
  }

  return mapParts(value, change);
};

const mapKeyword = (keyword: string, value: unknown, change: Change) => {
  if (KEYWORDS.values.includes(keyword)) {
    return value;
  }

  if (KEYWORDS.named.includes(keyword) && isRecord(value)) {
    return Object.fromEntries(
      listEntries(value).map(([name, one]) => [name, mapInside(one, change)]),
    );
  }

  return mapInside(value, change);
};

/** Changes a schema and each part of it, the innermost first. */
export const mapParts = (part: JsonSchema, change: Change): JsonSchema =>
  change(
    Object.fromEntries(
      listEntries(part).map(([keyword, value]) => [
        keyword,
        mapKeyword(keyword, value, change),
      ]),
    ),
  );
