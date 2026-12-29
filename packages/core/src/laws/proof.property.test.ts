import fc from "fast-check";
import { PLANS } from "src/laws/plans.fixture";
import { World } from "src/laws/World.fixture";
import { expect, test } from "vitest";

const { env } = process;

const LIVES = Number(env["DEED_LIVES"] ?? 500);

// The same lives each time, so that a build does not break by chance. `DEED_LIVES` and `DEED_SEED` take others.
const SEED = env["DEED_SEED"] === undefined ? 7 : Number(env["DEED_SEED"]);

// It takes seven seconds alone, and many times that on a machine that is busy.
const LONGEST = 40_000 + LIVES * 20;

const WORTH_IT = [
  "ran",
  "pressed twice",
  "incomplete",
  "denied",
  "unfit",
  "unclear",
  "absent",
  "asked",
  "said yes",
  "said yes to what went on already",
  "said no",
  "brought a yes",
  "brought no yes",
  "too late",
  "question taken away",
  "taken back",
  "taken back, and one more of the same is left",
];

test(
  "Deed and the diary say the same after every step of a random life",
  { timeout: LONGEST },
  async () => {
    const seen = new Map<string, number>();

    await fc.assert(
      fc.asyncProperty(PLANS, async (plan) => {
        const world = new World(plan);

        await world.live();

        for (const [what, count] of world.seen) {
          seen.set(what, (seen.get(what) ?? 0) + count);
        }
      }),
      {
        numRuns: LIVES,
        seed: SEED,
        // Whoever looks for the shortest life that fails would look for ever where one of them has no end.
        plugins: [
          fc.interruptAfterTimeLimit(LONGEST - 5_000, {
            failOnInterrupt: true,
          }),
        ],
      },
    );

    // A proof in which nothing happens proves nothing.
    for (const what of WORTH_IT) {
      expect(seen.get(what) ?? 0, what).toBeGreaterThan(LIVES / 200);
    }

    if (env["DEED_LIVES"] !== undefined) {
      console.info(
        LIVES,
        "lives, and no difference.",
        Object.fromEntries(seen),
      );
    }
  },
);
