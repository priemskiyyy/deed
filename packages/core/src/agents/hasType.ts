import type { Json } from "src/types/agents/Json";

const nameTypes = (value: Json) => {
  if (value === null) {
    return ["null"];
  }

  if (Array.isArray(value)) {
    return ["array"];
  }

  if (Number.isInteger(value)) {
    return ["number", "integer"];
  }

  return [typeof value];
};

/** Whether a value is of the `type` of a JSON Schema, or of one of them. */
export const hasType = (value: Json, type: unknown) => {
  if (type === undefined) {
    return true;
  }

  return nameTypes(value).some((name) => [type].flat().includes(name));
};
