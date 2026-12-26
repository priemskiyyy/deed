import { isRecord } from "src/internal/isRecord";

/** What is in one of them or in the other. */
export const join = (one: unknown, other: unknown): unknown => {
  if (one === undefined) {
    return other;
  }

  if (other === undefined || !isRecord(one) || !isRecord(other)) {
    return one;
  }

  if (Array.isArray(one) && Array.isArray(other)) {
    return Array.from(
      { length: Math.max(one.length, other.length) },
      (_, index) => join(one[index], other[index]),
    );
  }

  return Object.fromEntries(
    Array.from(
      new Set([...Object.keys(one), ...Object.keys(other)]),
      (name) => [name, join(one[name], other[name])],
    ),
  );
};
