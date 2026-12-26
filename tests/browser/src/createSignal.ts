/** Somebody to tell that something changed. */
export const createSignal = () => {
  const listeners = new Set<() => void>();

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    tell: () => {
      for (const listener of listeners) {
        listener();
      }
    },
  };
};
