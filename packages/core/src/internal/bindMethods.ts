/** So that `const { select } = deed` works. Every method, also one that comes later. */
export const bindMethods = (
  one: object,
  { prototype }: { prototype: object },
) => {
  for (const name of Object.getOwnPropertyNames(prototype)) {
    // What a class of yours has instead stays.
    const method: unknown = Reflect.get(one, name);

    if (name !== "constructor" && typeof method === "function") {
      const bound: unknown = method.bind(one);

      Reflect.set(one, name, bound);
    }
  }
};
