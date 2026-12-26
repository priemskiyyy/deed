import { Life } from "src/testing/stress/Life";
import { Random } from "src/testing/stress/Random";
import { sleep } from "src/testing/stress/sleep";
import type { AnyApp } from "src/types/testing/AnyApp";
import type { LifeOptions } from "src/types/testing/LifeOptions";
import type { Step } from "src/types/testing/Step";

/** Lets a life happen, up to the first thing that is not true. */
export const playLife = async <App extends AnyApp>(
  options: LifeOptions<App>,
  steps: Step[],
) => {
  const life = new Life(options);
  const stop = options.app.deed.draw();

  const play = async (step: Step) => {
    if (step.kind === "own") {
      await life.move(step.move);

      return;
    }

    await life[step.move](new Random(step.seed));
  };

  life.check();

  for (const step of steps) {
    if (life.found.length > 0) {
      break;
    }

    await play(step);
    // So that whatever does not wait is over.
    await sleep(0);
    life.check();
  }

  if (life.found.length === 0) {
    await life.settle();
    life.check();
  }

  stop();

  return life;
};
