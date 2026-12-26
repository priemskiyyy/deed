/** Does not compile where a case is forgotten. */
export const assertUnreachable = (value: never): never => {
  throw new Error(`Deed: nobody expected ${JSON.stringify(value)}.`);
};
