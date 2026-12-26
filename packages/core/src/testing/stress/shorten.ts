import type { Step } from "src/types/testing/Step";

/** Test runners stop a test after five seconds, and a longer story is better than none. */
const PATIENCE = 2_000;

/** Leaves out whatever is not needed to see the same failure, big parts first. */
export const shorten = async (
  steps: Step[],
  isFailing: (steps: Step[]) => Promise<boolean>,
) => {
  const end = Date.now() + PATIENCE;
  let shortest = steps;

  const leaveOut = async (size: number) => {
    for (let at = shortest.length - size; at >= 0; at -= size) {
      if (Date.now() > end) {
        return;
      }

      const shorter = [...shortest.slice(0, at), ...shortest.slice(at + size)];

      if (await isFailing(shorter)) {
        shortest = shorter;
      }
    }
  };

  for (const size of [16, 8, 4, 2, 1, 1]) {
    await leaveOut(size);
  }

  return shortest;
};
