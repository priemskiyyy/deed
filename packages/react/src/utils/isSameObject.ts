/** Whether both have the same fields, with the same in each. */
export const isSameObject = (
  one: object,
  other: object,
  isSame: (one: unknown, other: unknown) => boolean = Object.is,
) => {
  const fields: [string, unknown][] = Object.entries(one);

  return (
    fields.length === Object.keys(other).length &&
    fields.every(
      ([name, value]) =>
        Object.hasOwn(other, name) && isSame(value, Reflect.get(other, name)),
    )
  );
};
