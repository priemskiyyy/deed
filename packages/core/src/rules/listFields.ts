import { collectFields } from "src/rules/collectFields";
import type { Schema } from "src/types/Schema";

/**
 * The names of the fields that a schema wants, or `null` when it cannot say so. A file and a date have no word in JSON Schema, and Zod says at least their names when it is told to.
 */
export const listFields = (schema: Schema) => {
  try {
    const fields = collectFields(
      schema["~standard"].jsonSchema.input({
        target: "draft-2020-12",
        libraryOptions: { unrepresentable: "any" },
      }),
    );

    return new Set(fields.map(([name]) => name));
  } catch {
    return null;
  }
};
