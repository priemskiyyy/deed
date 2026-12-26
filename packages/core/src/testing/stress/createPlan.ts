import { Random } from "src/testing/stress/Random";
import type { Step } from "src/types/testing/Step";

type Common = Extract<Step, { kind: "common" }>["move"];

/** So many times each is in the hat. */
const COMMON: { [Name in Common]: number } = {
  press: 2,
  call: 3,
  ask: 3,
  try: 3,
  select: 1,
  unselect: 1,
  answer: 3,
  giveUp: 1,
  undo: 2,
  leave: 1,
  wait: 3,
};

/** And each of the app itself. */
const OWN = 2;

const isCommon = (name: string): name is Common => Object.hasOwn(COMMON, name);

/** What happens in one life, before it begins. */
export const createPlan = (
  { seed, steps }: { seed: number; steps: number },
  own: string[],
): Step[] => {
  const random = new Random(seed);

  const hat = [
    ...Object.keys(COMMON)
      .filter(isCommon)
      .flatMap((move) =>
        Array.from({ length: COMMON[move] }, () => (): Step => ({
          kind: "common",
          move,
          seed: random.below(1e9),
        })),
      ),
    ...own.flatMap((move) =>
      Array.from({ length: OWN }, () => (): Step => ({ kind: "own", move })),
    ),
  ];

  return Array.from({ length: steps }).flatMap(() => {
    const index = random.below(hat.length);

    return hat.slice(index, index + 1).map((draw) => draw());
  });
};
