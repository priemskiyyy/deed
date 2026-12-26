import { readParts } from "src/agents/readParts";
import type { Json } from "src/types/agents/Json";
import type { JsonSchema } from "src/types/agents/JsonSchema";

/** For ArkType a list is an object as well, when it has each field that has to be there. It has a `length`. */
export const mayBeObject = (value: Json, { required }: JsonSchema) =>
  Array.isArray(value) &&
  readParts(required).every(
    (name) => typeof name === "string" && name in value,
  );
