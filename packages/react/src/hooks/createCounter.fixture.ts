/** Counts, and breaks what would never end by itself. */
export const createCounter = ({ most = 100 }: { most?: number } = {}) => {
  const counter = {
    times: 0,
    count: () => {
      counter.times += 1;

      if (counter.times > most) {
        throw new Error("It renders for ever.");
      }
    },
  };

  return counter;
};
