import { isSameObject } from "src/utils/isSameObject";

/** Nobody writes down an input that is deeper. One that leads back to itself is. */
const DEEPEST = 20;

const isObject = (value: unknown): value is object =>
  typeof value === "object" && value !== null;

const isPlain = (value: object) =>
  Array.isArray(value) || Object.getPrototypeOf(value) === Object.prototype;

/** Whether two inputs say the same, also with a list in them. A file is only the same as itself, and a day is the same as the same day. */
export const isSameInput = (
  one: unknown,
  other: unknown,
  depth = 0,
): boolean => {
  if (Object.is(one, other)) {
    return true;
  }

  if (one instanceof Date && other instanceof Date) {
    return one.getTime() === other.getTime();
  }

  if (
    !isObject(one) ||
    !isObject(other) ||
    !isPlain(one) ||
    !isPlain(other) ||
    Array.isArray(one) !== Array.isArray(other) ||
    depth > DEEPEST
  ) {
    return false;
  }

  return isSameObject(one, other, (field, otherField) =>
    isSameInput(field, otherField, depth + 1),
  );
};
