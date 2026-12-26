/** Every field with its value. `Object.entries` says that each is `any`. */
export const listEntries = (value: object): [string, unknown][] =>
  Object.entries(value);
