/**
 * A JSON Schema of the draft 2020-12.
 *
 * @example
 * ```ts
 * const empty: JsonSchema = { type: "object", properties: {} };
 * ```
 */
export type JsonSchema = { [keyword: string]: unknown };
