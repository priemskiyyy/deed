import type { JsonSchema } from "src/types/agents/JsonSchema";

/** Whether a part names fields. One that does not may be a record, where every name is right. */
export const hasNames = ({ properties, patternProperties }: JsonSchema) =>
  properties !== undefined || patternProperties !== undefined;
