import type { Issue } from "src/types/Issue";

type Result<Out> =
  { value: Out; issues?: undefined } | { issues: ArrayLike<Issue> };

type Convert = (options: {
  target: "draft-2020-12";
  libraryOptions?: { [name: string]: unknown } | undefined;
}) => { [keyword: string]: unknown };

/**
 * What Zod, ArkType, Valibot and Effect agreed on: https://standardschema.dev, with JSON Schema. Written down here, so that nothing has to be installed. Without a second type, what comes out is what went in.
 *
 * @example
 * ```ts
 * const note = z.object({ note: z.string() }) satisfies Schema;
 * ```
 */
export type Schema<In = unknown, Out = In> = {
  "~standard": {
    version: 1;
    vendor: string;
    types?: { input: In; output: Out } | undefined;
    validate: (value: unknown) => Result<Out> | Promise<Result<Out>>;
    jsonSchema: { input: Convert; output: Convert };
  };
};
