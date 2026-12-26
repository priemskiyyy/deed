import type { Run } from "src/types/internal/Run";
import type { Last } from "src/types/Last";

/** So many steps can be taken back. */
const LONGEST = 50;

type Wanted = { isAsked: boolean; confirm?: Run["confirm"] };

/** What one person did here. With the next person comes the next visit, and nothing of the last one is left. */
export class Visit {
  #runs = new Map<string, Run[]>();
  #steps: Last[] = [];

  /**
   * The run that is the same for whoever comes now: one that is being done already. Whoever has to be asked too waits for the same answer. Whoever does not have to be asked waits for nobody's.
   */
  findRun(names: string[], { isAsked, confirm }: Wanted) {
    const same = names.flatMap((name) => this.#runs.get(name) ?? []);

    return (
      same.find(({ isDoing }) => isDoing) ??
      same.find((run) => isAsked && run.confirm === confirm)
    );
  }

  begin(names: string[], run: Run) {
    for (const name of names) {
      this.#runs.set(name, [...(this.#runs.get(name) ?? []), run]);
    }
  }

  end(names: string[], run: Run) {
    for (const name of names) {
      const others = (this.#runs.get(name) ?? []).filter(
        (other) => other !== run,
      );

      if (others.length === 0) {
        this.#runs.delete(name);
      } else {
        this.#runs.set(name, others);
      }
    }
  }

  get isBusy() {
    return this.#runs.size > 0;
  }

  get lastStep() {
    return this.#steps.at(-1) ?? null;
  }

  addStep(step: Last) {
    this.#steps = [...this.#steps, step].slice(-LONGEST);
  }

  removeStep(step: Last) {
    this.#steps = this.#steps.filter((other) => other !== step);
  }
}
