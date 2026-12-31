import { isSameObject } from "src/utils/isSameObject";

/** Nobody writes down an input that is deeper. One that leads back to itself is. */
const DEEPEST = 20;

const isObject = (value: unknown): value is object =>
  typeof value === "object" && value !== null;

const isPlain = (value: object) => {
  const prototype: unknown = Object.getPrototypeOf(value);

  // Another realm, such as the one of `fetch` in a test with Jest, has an `Object.prototype` of its own.
  return (
    Array.isArray(value) ||
    prototype === null ||
    Object.getPrototypeOf(prototype) === null
  );
};

/** Also a day of another realm, which is no `instanceof` our `Date`. */
const isDate = (value: unknown): value is Date =>
  Object.prototype.toString.call(value) === "[object Date]";

/** Whether two inputs say the same, also with a list in them. A file is only the same as itself, and a day is the same as the same day. */
export const isSameInput = (
  one: unknown,
  other: unknown,
  depth = 0,
): boolean => {
  if (Object.is(one, other)) {
    return true;
  }

  if (isDate(one) && isDate(other)) {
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
