/** A promise that somebody else settles. `Promise.withResolvers` is too young for a phone. */
export const createDeferred = <Value>() => {
  const waiting: ((value: Value | Promise<Value>) => void)[] = [];

  const promise = new Promise<Value>((resolve) => {
    waiting.push(resolve);
  });

  return {
    promise,
    resolve: (value: Value | Promise<Value>) => {
      for (const resolve of waiting) {
        resolve(value);
      }
    },
  };
};
