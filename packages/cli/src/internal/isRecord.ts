/** An object whose fields can be read by their names. */
export const isRecord = (
  value: unknown,
): value is { [name: string]: unknown } =>
  typeof value === "object" && value !== null;
