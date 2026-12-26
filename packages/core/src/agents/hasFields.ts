import type { JsonSchema } from "src/types/agents/JsonSchema";

/** Whether a part names at least one field. The `object` of ArkType takes everything, and is written with none. */
export const hasFields = ({ properties }: JsonSchema) =>
  Object.keys(properties ?? {}).length > 0;
