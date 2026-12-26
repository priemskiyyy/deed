/** Makes an object say what another one says. */
export const rewrite = (one: object, other: object) => {
  for (const name of Object.keys(one)) {
    Reflect.deleteProperty(one, name);
  }

  Object.assign(one, other);
};
