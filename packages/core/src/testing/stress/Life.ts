import { answerYes } from "src/testing/attack/answerYes";
import { checkResult } from "src/testing/attack/checkResult";
import { tryAction } from "src/testing/attack/tryAction";
import { endSentence } from "src/testing/endSentence";
import type { Random } from "src/testing/stress/Random";
import { sleep } from "src/testing/stress/sleep";
import { writeInput } from "src/testing/stress/writeInput";
import type { Entry } from "src/types/Entry";
import type { Outcome } from "src/types/Outcome";
import type { AnyApp } from "src/types/testing/AnyApp";
import type { LifeOptions } from "src/types/testing/LifeOptions";

type Answer = Outcome | { status: "unknown" };

/** One app, and everything that can happen to it. What makes no sense now, such as an answer without a question, does nothing. */
export class Life<App extends AnyApp> {
  /** What happened, in words. */
  story: string[] = [];
  /** Every action that was done at least once. */
  done = new Set<string>();
  /** Everything that was not true. */
  found: string[] = [];
  #options: LifeOptions<App>;
  #entries: Entry[];
  #running = new Set<string>();
  #selections: (() => void)[] = [];
  #agents: AbortController[] = [];

  constructor(options: LifeOptions<App>) {
    this.#options = options;
    this.#entries = options.app.deed.known();
  }

  get #deed() {
    return this.#options.app.deed;
  }

  /** Somebody takes a row of the menu. */
  press(random: Random) {
    const row = random.pick(this.#deed.offers());

    if (row === undefined) {
      return;
    }

    this.#follow(`press ${row.id}`, row.action, row.run());
  }

  call(random: Random) {
    const { id, input, words } = this.#choose(random);

    this.#follow(
      `call ${words}`,
      id,
      this.#deed.run(id, input, { from: "button" }),
    );
  }

  /** An agent that a person has to allow each change. */
  ask(random: Random) {
    const { id, input, words } = this.#choose(random);
    const agent = new AbortController();

    this.#agents.push(agent);
    this.#follow(
      `an agent calls ${words}`,
      id,
      this.#deed.run(id, input, {
        from: "agent",
        isAsked: true,
        signal: agent.signal,
      }),
    );
  }

  giveUp() {
    const agent = this.#agents.shift();

    if (agent === undefined) {
      return;
    }

    this.story.push("the agent gives up");
    agent.abort();
  }

  /** One action from its begin to its end, and back, while nothing else happens. */
  async try(random: Random) {
    const { entry, id, input, words } = this.#choose(random);

    if (this.#running.size > 0) {
      return;
    }

    const { app, mayFail } = this.#options;
    const trying = tryAction(app, entry, input, mayFail);

    this.#follow(
      `try ${words}`,
      id,
      trying.then(({ outcome }) => outcome),
    );
    await this.settle();

    if (this.#running.size === 0) {
      this.found.push(...(await trying).found);
    }
  }

  /** Something is chosen on the screen. */
  select(random: Random) {
    const { input } = this.#choose(random);

    this.story.push(`select ${writeInput(input)}`);
    this.#selections.push(this.#deed.select(input));
  }

  unselect() {
    const leave = this.#selections.shift();

    if (leave === undefined) {
      return;
    }

    this.story.push("unselect the first");
    leave();
  }

  answer(random: Random) {
    const question = this.#deed.question();

    if (question === null) {
      return;
    }

    const isYes = random.below(3) > 0;

    this.story.push(`say ${isYes ? "yes" : "no"} to ${question.action}`);
    question.answer(isYes);
  }

  undo() {
    const last = this.#deed.last();

    if (last === null) {
      return;
    }

    const words = `undo ${last.action}`;

    this.#track(words, async () => {
      const undone = await this.#deed.undo();

      if (undone?.status === "failed" && !this.#options.mayFail(undone.error)) {
        this.found.push(
          endSentence(
            `The undo of "${last.action}" fails: ${String(undone.error)}`,
          ),
        );
      }
    });
  }

  leave() {
    this.story.push("somebody else is here");
    this.#deed.reset();
  }

  async wait() {
    this.story.push("wait");
    await sleep(1);
  }

  /** Something of the app itself. */
  async move(name: string) {
    this.story.push(name);
    await this.#options.moves.get(name)?.(this.#options.app);
  }

  /** What has to be true now. */
  check() {
    const ids = this.#deed.offers().map(({ id }) => id);

    if (new Set(ids).size < ids.length) {
      this.found.push("Two rows of the menu have the same id.");
    }

    // While something runs, an app may be between two states.
    if (this.#running.size > 0) {
      return;
    }

    for (const [name, law] of this.#options.laws) {
      const answer = law(this.#options.app);

      if (answer === false) {
        this.found.push(`It is not true that ${name}.`);
      }

      if (typeof answer === "string") {
        this.found.push(`It is not true that ${name}: ${answer}`);
      }
    }
  }

  /** Says yes to whatever is still open, and waits until nothing runs. */
  async settle() {
    const end = Date.now() + this.#options.patience;
    const stop = answerYes(this.#deed);

    this.#deed.refresh();

    while (this.#running.size > 0 && Date.now() < end) {
      await sleep(1);
    }

    stop();

    for (const words of this.#running) {
      this.found.push(`This has no end: ${words}`);
    }
  }

  #choose(random: Random) {
    const entry = random.pick(this.#entries);

    if (entry === undefined) {
      throw new Error("Deed: a list without actions has nothing to stress.");
    }

    const { id } = entry;
    const input = random.pick(this.#options.inputs.get(id) ?? [{}]) ?? {};

    return { entry, id, input, words: `${id} ${writeInput(input)}` };
  }

  #follow(words: string, id: string, answer: Promise<Answer>) {
    this.#track(words, async () => {
      this.#judge(id, await answer);
    });
  }

  #judge(id: string, outcome: Answer) {
    if (outcome.status === "failed" && !this.#options.mayFail(outcome.error)) {
      this.found.push(endSentence(`"${id}" fails: ${String(outcome.error)}`));
    }

    if (outcome.status !== "done") {
      return;
    }

    this.done.add(id);

    for (const entry of this.#entries) {
      if (entry.id === id) {
        this.found.push(...checkResult(entry, outcome.result));
      }
    }
  }

  #track(words: string, work: () => Promise<void>) {
    const name = `${words} (${this.story.length + 1})`;

    this.story.push(words);
    this.#running.add(name);
    work()
      .catch((error: unknown) => {
        this.found.push(endSentence(`"${words}" throws: ${String(error)}`));
      })
      .finally(() => {
        this.#running.delete(name);
      });
  }
}
