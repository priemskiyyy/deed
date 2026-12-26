/**
 * The JSON Schema of an object, which is what every protocol for agents wants.
 *
 * @example
 * ```ts
 * const nothing: ObjectSchema = { type: "object", properties: {} };
 * ```
 */
export type ObjectSchema = { type: "object"; [keyword: string]: unknown };
