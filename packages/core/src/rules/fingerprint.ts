import { isPlain } from "src/internal/isPlain";
import { identify } from "src/rules/identify";
import { listEntries } from "src/rules/listEntries";

/**
 * The same text for the same thing, also when it was written in another order, and never for two things. A file, or an object of a class of yours, is only the same as itself. With `isDeep`, an object of a class is what is in it.
 */
export const fingerprint = (
  value: unknown,
  { isDeep = false }: { isDeep?: boolean } = {},
) => {
  // The way down to where it is, so that a circle comes to an end.
  const path: object[] = [];

  const readFields = (value: object) =>
    listEntries(value)
      .flatMap(([name, field]) => {
        if (field === undefined) {
          return [];
        }

        return [`${JSON.stringify(name)}:${read(field)}`];
      })
      .sort()
      .join();

  const readObject = (value: object) => {
    if (Array.isArray(value)) {
      return `[${value.map(read).join()}]`;
    }

    if (value instanceof Date) {
      return `Date(${value.getTime()})`;
    }

    if (value instanceof Map) {
      const fields: Map<unknown, unknown> = value;

      return `Map(${Array.from(
        fields,
        ([key, field]) => `${read(key)},${read(field)}`,
      )
        .sort()
        .join(";")})`;
    }

    if (value instanceof Set) {
      return `Set(${Array.from(value, read).sort().join()})`;
    }

    if (isPlain(value)) {
      return `{${readFields(value)}}`;
    }

    // Private fields and files show nothing of what is in them.
    if (isDeep && Object.keys(value).length > 0) {
      return `${value.constructor.name}{${readFields(value)}}`;
    }

    return identify(value);
  };

  const read = (value: unknown): string => {
    if (typeof value === "string") {
      return JSON.stringify(value);
    }

    if (typeof value === "bigint") {
      return `${value}n`;
    }

    if (typeof value === "function") {
      return identify(value);
    }

    if (typeof value !== "object" || value === null) {
      return String(value);
    }

    const above = path.indexOf(value);

    if (above >= 0) {
      return `^${above}`;
    }

    path.push(value);

    const text = readObject(value);

    path.pop();

    return text;
  };

  return read(value);
};
