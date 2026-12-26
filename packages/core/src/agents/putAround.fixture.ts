import type { Schema } from "src/types/Schema";

/** The same schema, with something of the app around it that passes on nothing that Deed asks for. So there is nothing but what the library writes for everybody. */
export const putAround = <Input, Output>(
  schema: Schema<Input, Output>,
): Schema<Input, Output> => {
  const { "~standard": standard } = schema;
  const { input, output } = standard.jsonSchema;

  return {
    "~standard": {
      ...standard,
      jsonSchema: {
        input: ({ target }) => input({ target }),
        output: ({ target }) => output({ target }),
      },
    },
  };
};
