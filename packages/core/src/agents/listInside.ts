import { KEYWORDS } from "src/agents/KEYWORDS";
import { isRecord } from "src/internal/isRecord";
import { listEntries } from "src/rules/listEntries";
import type { JsonSchema } from "src/types/agents/JsonSchema";

/** Every schema that is right inside of a part. */
export const listInside = (part: JsonSchema): JsonSchema[] =>
  listEntries(part).flatMap(([keyword, value]) => {
    if (KEYWORDS.values.includes(keyword) || !isRecord(value)) {
      return [];
    }

    if (Array.isArray(value) || KEYWORDS.named.includes(keyword)) {
      return Object.values(value).filter(isRecord);
    }

    return [value];
  });
