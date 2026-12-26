import type { Schema } from "src/types/Schema";

/** The same schema from a library that Deed does not know. Nobody can ask it, and a plain object of Zod seems to refuse other fields. */
export const hideVendor = <Input, Output>(
  schema: Schema<Input, Output>,
): Schema<Input, Output> => ({
  "~standard": { ...schema["~standard"], vendor: "somebody" },
});
