import { readSamples } from "src/testing/readSamples";
import { createPlan } from "src/testing/stress/createPlan";
import { playLife } from "src/testing/stress/playLife";
import { shorten } from "src/testing/stress/shorten";
import type { AnyApp } from "src/types/testing/AnyApp";
import type { Report } from "src/types/testing/Report";
import type { Step } from "src/types/testing/Step";
import type { StressOptions } from "src/types/testing/StressOptions";

/**
 * Lives many random lives in new apps: people press, agents ask and give up, somebody says no, takes back and leaves, and all of it at once. It says the first thing that is not true, and the shortest story that still shows it.
 *
 * Without laws of yours it looks for whatever fails, has no end, only says that it reads, does not come back with its undo, or does not fit its output.
 *
 * @example
 * ```ts
 * test("nothing is lost, whatever happens", async () => {
 *   const { broken, untouched } = await stress(createApp, {
 *     inputs: { "notes.archive": [{ note: "1" }, { note: "2" }] },
 *     laws: { "every note is somewhere": ({ notes }) => notes.size === 3 },
 *   });
 *
 *   expect(broken).toBe(null);
 *   expect(untouched).toEqual([]);
 * });
 * ```
 */
export const stress = async <App extends AnyApp>(
  create: () => App | Promise<App>,
  {
    inputs = {},
    moves = {},
    laws = {},
    mayFail = () => false,
    lives = 50,
    steps = 25,
    seed = 1,
    patience = 1000,
  }: StressOptions<App> = {},
) => {
  const samples = readSamples(inputs);

  const play = async (plan: Step[]) =>
    playLife(
      {
        app: await create(),
        inputs: samples,
        moves: new Map(Object.entries(moves)),
        laws: new Map(Object.entries(laws)),
        mayFail,
        patience,
      },
      plan,
    );

  const { deed } = await create();
  const untouched = new Set(deed.known().map(({ id }): string => id));
  const counts: Report["moves"] = {};

  const finish = (life: number, broken: Report["broken"]): Report => ({
    lives: life,
    moves: counts,
    untouched: Array.from(untouched),
    broken,
  });

  for (let life = 0; life < lives; life += 1) {
    const own = seed + life;
    const plan = createPlan({ seed: own, steps }, Object.keys(moves));
    const { found, done, story } = await play(plan);
    const [law] = found;

    for (const { move } of plan) {
      counts[move] = (counts[move] ?? 0) + 1;
    }

    for (const id of done) {
      untouched.delete(id);
    }

    if (law !== undefined) {
      const shortest = await shorten(plan, async (shorter) =>
        (await play(shorter)).found.includes(law),
      );

      const again = await play(shortest);

      return finish(life + 1, {
        law,
        // An app with chance of its own may not fail twice in the same way.
        story: again.found.includes(law) ? again.story : story,
        seed: own,
        life: life + 1,
      });
    }
  }

  return finish(lives, null);
};
