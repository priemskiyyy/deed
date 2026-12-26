const numbers = new WeakMap<object, number>();
let count = 0;

/** A number for whatever is only the same as itself, such as a file. */
export const identify = (value: object) => {
  const known = numbers.get(value);

  if (known !== undefined) {
    return `#${known}`;
  }

  count += 1;
  numbers.set(value, count);

  return `#${count}`;
};
