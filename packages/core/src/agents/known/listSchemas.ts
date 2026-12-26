import { isRecord } from "src/internal/isRecord";

/** A library keeps one schema, a list of them, or an object with a schema in each field. */
export const listSchemas = <One>(
  value: unknown,
  isOne: (value: unknown) => value is One,
): One[] => {
  if (isOne(value)) {
    return [value];
  }

  if (!isRecord(value)) {
    return [];
  }

  return Object.values(value).filter(isOne);
};
