/** Whether both are lists, or none is. */
export const isAlike = (one: object, other: object) =>
  Array.isArray(one) === Array.isArray(other);
