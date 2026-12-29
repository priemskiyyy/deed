import { tools } from "src/agents/tools";
import { Deed } from "src/Deed";
import { createDeferred } from "src/internal/createDeferred";
import {
  findLast,
  findQuestion,
  findRun,
  isGivenUp,
  isWhole,
  readGiven,
  readSelection,
  readState,
  writeKey,
} from "src/laws/model.fixture";
import type { Given, ModelRule, Page } from "src/laws/model.fixture";
import type { Brought, Plan, Step } from "src/laws/plans.fixture";
import type { AnyAction } from "src/types/AnyAction";
import type { Decision } from "src/types/Decision";
import type { May } from "src/types/May";
import type { Outcome } from "src/types/Outcome";
import type { State } from "src/types/State";
import { expect } from "vitest";
import { z } from "zod";

type Work = {
  signal: AbortSignal;
  finish: (isGood: boolean) => void;
};

/** Somebody who waits for a run, and what they heard. */
type Waiting = { run: number; answer: string | null };

const ANSWERS: { [Name in Exclude<State, "ready">]: string } = {
  incomplete: "invalid",
  denied: "denied",
  unfit: "unfit",
  unclear: "unclear",
  absent: "absent",
};

const createField = ({ isNullable }: { isNullable: boolean }) => {
  if (isNullable) {
    return z.string().nullable();
  }

  return z.string();
};

const createConfirm = (brings: Brought) => {
  if (brings === null) {
    return undefined;
  }

  return () => {
    if (brings === "mistake") {
      throw new Error("nobody could be reached");
    }

    return brings === "yes";
  };
};

const createInput = ({ fields, isStrict }: ModelRule) => {
  const shape = Object.fromEntries(
    fields.map((field) => [field.name, createField(field)]),
  );

  if (isStrict) {
    return z.strictObject(shape);
  }

  return z.object(shape);
};

/** Lets everything go on that waits for nothing but a promise. */
const settle = async () => {
  for (const _ of Array.from({ length: 30 })) {
    await Promise.resolve();
  }
};

/** A Deed and a diary that live the same life. After every step both have to say the same. */
export class World {
  /** How often something worth proving happened. */
  seen = new Map<string, number>();
  #plan: Plan;
  #deed: Deed<{ x: { [name: string]: AnyAction } }>;
  #diary: Page[] = [];
  #time = 0;
  #who = "ada";
  #odd = new Set<string | null>();
  #areRightsKnown = true;
  #isUndoGood = true;
  /** What `run` and `undo` were called with, and what the diary says about it. */
  #did: string[] = [];
  #expected: string[] = [];
  #begun: Work[] = [];
  #works = new Map<number, Work>();
  #leaving = new Map<number, () => void>();
  #agents = new Map<number, AbortController>();
  #waiting = new Map<number, Waiting>();

  constructor(plan: Plan) {
    this.#plan = plan;
    this.#deed = new Deed({
      who: () => this.#who,
      explain: ({ status }) => status,
      actions: {
        x: Object.fromEntries(
          plan.rules.map((rule) => [
            rule.id.slice(2),
            this.#createAction(rule),
          ]),
        ),
      },
    });
    this.#deed.draw();

    if (plan.isHeard) {
      this.#deed.subscribe(() => {});
    }
  }

  async live() {
    this.#compare("the beginning");

    for (const step of this.#plan.steps) {
      this.#time += 1;
      await this.#play(step);
      await settle();
      this.#compare(step.act);
    }
  }

  #createAction(rule: ModelRule): AnyAction {
    const input = createInput(rule);

    const all: AnyAction = {
      title: () => rule.id,
      describe: "Does something to it",
      kind: rule.kind,
      input,
      can: (who) =>
        this.#say(rule, "can", rule.owner === null || rule.owner === who),
      when: (given) =>
        this.#say(
          rule,
          "when",
          !Object.values(input.parse(given)).some((value) =>
            this.#odd.has(value),
          ),
        ),
    };

    if (rule.hasRun) {
      all.run = (given, { signal }) => this.#work(rule, given, signal);
    }

    if (rule.hasUndo) {
      all.undo = (given) => {
        if (!this.#isUndoGood) {
          throw new Error("no way back");
        }

        this.#did.push(`back ${rule.id} ${writeKey(rule, input.parse(given))}`);
      };
    }

    return all;
  }

  /** What a rule answers. One that decides knows nothing without the rights. */
  #say(
    { decides }: ModelRule,
    name: "can" | "when",
    isRight: boolean,
  ): May<Decision> {
    if (decides !== name) {
      return isRight || "no";
    }

    if (!this.#areRightsKnown) {
      return { status: "unknown" };
    }

    return { status: isRight ? "yes" : "no" };
  }

  #work(rule: ModelRule, input: unknown, signal: AbortSignal) {
    const { promise, resolve } = createDeferred<string>();
    const given = createInput(rule).parse(input);

    this.#did.push(`${rule.id} ${writeKey(rule, given)}`);
    this.#begun.push({
      signal,
      finish: (isGood) => {
        if (isGood) {
          resolve(rule.id);
        } else {
          resolve(Promise.reject(new Error("bad luck")));
        }
      },
    });

    return promise;
  }

  #write(page: Page) {
    this.#diary.push(page);
  }

  #mark(what: string) {
    this.seen.set(what, (this.seen.get(what) ?? 0) + 1);
  }

  #findRule(index: number) {
    const rule = this.#plan.rules[index];

    if (rule === undefined) {
      throw new Error("A step is about an action that is not there.");
    }

    return rule;
  }

  async #play(step: Step) {
    const at = this.#time;

    if (step.act === "select") {
      this.#leaving.set(at, this.#deed.select(step.fields));
      this.#write({ what: "select", at, fields: step.fields });
    }

    if (step.act === "mount") {
      const rule = this.#findRule(step.rule);
      const handle = this.#deed.do.x[rule.id.slice(2)];

      const stop = handle?.on({
        run: (input, { signal }) => this.#work(rule, input, signal),
      });

      this.#leaving.set(at, () => stop?.());
      this.#write({ what: "mount", at, action: rule.id });
    }

    if (step.act === "leave") {
      this.#pick(this.#leaving, step.pick, (of, leave) => {
        leave();
        this.#leaving.delete(of);
        this.#write({ what: "leave", of });
      });
    }

    if (step.act === "press") {
      const rule = this.#findRule(step.rule);
      const handle = this.#deed.do.x[rule.id.slice(2)];

      await this.#want(rule, step.given, "button", () =>
        handle?.press(step.given),
      );
    }

    if (step.act === "code") {
      const rule = this.#findRule(step.rule);
      const handle = this.#deed.do.x[rule.id.slice(2)];

      await this.#want(rule, step.given, "code", () => handle?.(step.given));
    }

    if (step.act === "row") {
      const rule = this.#findRule(step.rule);

      await this.#want(rule, {}, "menu", () =>
        this.#deed
          .offers()
          .find(({ id }) => id === rule.id)
          ?.run(),
      );
    }

    if (step.act === "agent") {
      const rule = this.#findRule(step.rule);
      const agent = new AbortController();

      this.#agents.set(at, agent);
      await this.#want(
        rule,
        step.given,
        "agent",
        () =>
          this.#deed.run(rule.id, step.given, {
            from: "agent",
            isAsked: true,
            signal: agent.signal,
            confirm: createConfirm(step.brings),
          }),
        step.brings,
      );
    }

    if (step.act === "give up") {
      this.#pick(this.#agents, step.pick, (of, agent) => {
        agent.abort();
        this.#agents.delete(of);
        this.#giveUp(of);
      });
    }

    if (step.act === "answer") {
      this.#answer(step);
    }

    if (step.act === "press anyway") {
      const asked = this.#findAsked();

      if (asked !== null) {
        const { rule, given } = asked;

        await this.#want(rule, given, "button", () =>
          this.#deed.do.x[rule.id.slice(2)]?.press(given),
        );
      }
    }

    if (step.act === "finish") {
      this.#pick(this.#works, step.pick, (of, work) => {
        work.finish(step.isGood);
        this.#works.delete(of);
        this.#write({
          what: "end",
          of,
          answer: step.isGood ? "done" : "failed",
        });
      });
    }

    if (step.act === "undo") {
      await this.#undo(step);
    }

    if (step.act === "reset") {
      this.#refuseAll();
      this.#deed.reset();
      this.#write({ what: "reset" });
    }

    if (step.act === "who") {
      this.#who = step.name;
      this.#deed.refresh();
      this.#write({ what: "who", name: step.name });
    }

    if (step.act === "odd") {
      this.#odd.delete(step.value);

      if (step.isOdd) {
        this.#odd.add(step.value);
      }

      this.#deed.refresh();
      this.#write({ what: "odd", value: step.value, isOdd: step.isOdd });
    }

    if (step.act === "rights") {
      this.#areRightsKnown = step.areKnown;
      this.#deed.refresh();
      this.#write({ what: "rights", areKnown: step.areKnown });
    }
  }

  #pick<Item>(
    all: Map<number, Item>,
    index: number,
    use: (at: number, item: Item) => void,
  ) {
    const entry = Array.from(all)[index % Math.max(all.size, 1)];

    if (entry !== undefined) {
      use(...entry);
    }
  }

  /** Somebody wants something. The diary says first what has to come of it. */
  async #want(
    rule: ModelRule,
    given: Given,
    from: "button" | "menu" | "agent" | "code",
    run: () => Promise<Outcome | { status: "unknown" }> | undefined,
    brings: Brought = null,
  ) {
    const at = this.#time;
    const isPerson = from === "button" || from === "menu";
    const all = readGiven(this.#diary, rule, given, { isPerson });
    const state = readState(this.#diary, rule, all);
    const input = writeKey(rule, all);

    const willAsk =
      rule.kind === "final" || (from === "agent" && rule.kind === "change");

    // What does not fit is not the same as anything that runs. And whoever brings their own answer waits for nobody else's.
    const running = isWhole(rule, all)
      ? findRun(this.#diary, {
          action: rule.id,
          input,
          isAsked: willAsk && brings === null,
        })
      : null;

    const waiting: Waiting = { run: running ?? at, answer: null };

    this.#waiting.set(at, waiting);

    run()?.then(
      ({ status }) => {
        waiting.answer = status;
      },
      () => {
        waiting.answer = "it threw";
      },
    );

    if (running !== null) {
      this.#write({ what: "join", at, of: running });
      this.#mark("pressed twice");

      return;
    }

    this.#write({ what: "begin", at, action: rule.id, input });

    if (state !== "ready") {
      this.#write({ what: "end", of: at, answer: ANSWERS[state] });
      this.#mark(state);

      return;
    }

    if (willAsk) {
      if (brings === "yes") {
        this.#mark("brought a yes");
        this.#expectWork(at, rule, input);

        return;
      }

      if (brings !== null) {
        this.#mark("brought no yes");
        this.#write({ what: "end", of: at, answer: "refused" });

        return;
      }

      this.#write({ what: "ask", of: at });
      this.#mark("asked");

      return;
    }

    this.#expectWork(at, rule, input);
  }

  #expectWork(of: number, rule: ModelRule, input: string) {
    this.#expected.push(`${rule.id} ${input}`);
    this.#write({ what: "work", of });
    this.#mark("ran");
  }

  #giveUp(of: number) {
    const run = this.#waiting.get(of)?.run;
    const question = findQuestion(this.#diary);

    this.#write({ what: "quit", of });

    if (run === undefined || !isGivenUp(this.#diary, run)) {
      return;
    }

    const isWaiting = this.#diary.some(
      (page) => page.what === "ask" && page.of === run,
    );

    const isGoing = this.#diary.some(
      (page) =>
        (page.what === "work" || page.what === "end") && page.of === run,
    );

    if (isWaiting && !isGoing) {
      this.#write({ what: "end", of: run, answer: "refused" });
      this.#mark(question === run ? "question taken away" : "gave up in line");
    }
  }

  /** What the question is about that somebody sees now. */
  #findAsked() {
    const of = findQuestion(this.#diary);

    const begin = this.#diary.find(
      (page) => page.what === "begin" && page.at === of,
    );

    if (of === null || begin?.what !== "begin") {
      return null;
    }

    const rule = this.#plan.rules.find(({ id }) => id === begin.action);

    if (rule === undefined) {
      throw new Error("A question is about an action that is not there.");
    }

    const readFields: (text: string) => [string, string | null][] = JSON.parse;
    const given = Object.fromEntries(readFields(begin.input));

    return { of, rule, given, input: begin.input };
  }

  #answer({ isYes }: { isYes: boolean }) {
    const asked = this.#findAsked();
    const question = this.#deed.question();

    question?.answer(isYes);

    // Only the first answer counts.
    question?.answer(!isYes);

    if (asked === null) {
      return;
    }

    const { of, rule, given, input } = asked;

    if (!isYes) {
      this.#write({ what: "end", of, answer: "refused" });
      this.#mark("said no");

      return;
    }

    const state = readState(this.#diary, rule, given);

    const other = findRun(this.#diary, {
      action: rule.id,
      input,
      isAsked: false,
    });

    if (state === "ready" && other !== null) {
      this.#mark("said yes to what went on already");
      this.#write({ what: "join", at: of, of: other });

      this.#moveWaiting(of, other);

      return;
    }

    if (state === "ready") {
      this.#mark("said yes");
      this.#expectWork(of, rule, input);

      return;
    }

    this.#write({ what: "end", of, answer: ANSWERS[state] });
    this.#mark("too late");
  }

  async #undo({ isGood }: { isGood: boolean }) {
    const of = findLast(this.#diary, this.#plan.rules);

    this.#isUndoGood = isGood;

    const undone = await this.#deed.undo();

    if (of === null) {
      expect(undone).toBe(null);

      return;
    }

    expect(undone?.status).toBe(isGood ? "done" : "failed");

    if (!isGood) {
      return;
    }

    const begin = this.#diary.find(
      (page) => page.what === "begin" && page.at === of,
    );

    if (begin?.what === "begin") {
      this.#expected.push(`back ${begin.action} ${begin.input}`);
      this.#write({ what: "back", of });
      this.#mark("taken back");
      this.#markLeft(begin.action);
    }
  }

  /** Whether one more of the same can be taken back now. A Deed that forgets it would go unnoticed for long. */
  #markLeft(action: string) {
    const next = findLast(this.#diary, this.#plan.rules);

    const isSame = this.#diary.some(
      (page) =>
        page.what === "begin" && page.at === next && page.action === action,
    );

    if (isSame) {
      this.#mark("taken back, and one more of the same is left");
    }
  }

  /** Whoever waits for this run waits for the other one from now on. */
  #moveWaiting(from: number, to: number) {
    for (const waiting of this.#waiting.values()) {
      if (waiting.run === from) {
        waiting.run = to;
      }
    }
  }

  /** The next person answers nothing for the last one. */
  #refuseAll() {
    for (;;) {
      const of = findQuestion(this.#diary);

      if (of === null) {
        return;
      }

      this.#write({ what: "end", of, answer: "refused" });
    }
  }

  #compare(where: string) {
    const say = (what: string) => `${what}, after ${where}`;

    this.#takeWork(say);

    expect(this.#did, say("what was done")).toEqual(this.#expected);
    expect(this.#deed.selected(), say("the selection")).toEqual(
      Object.fromEntries(readSelection(this.#diary)),
    );

    for (const [of, { signal }] of this.#works) {
      expect(signal.aborted, say("given up")).toBe(isGivenUp(this.#diary, of));
    }

    this.#compareAnswers(say);
    this.#compareOpen(say);
    this.#compareButtons(say);
  }

  /** Whatever began just now belongs to the run that the diary says works. */
  #takeWork(say: (what: string) => string) {
    const missing = this.#diary.flatMap((page) => {
      if (page.what !== "work" || this.#works.has(page.of)) {
        return [];
      }

      const hasEnded = this.#diary.some(
        (other) => other.what === "end" && other.of === page.of,
      );

      if (hasEnded) {
        return [];
      }

      return [page.of];
    });

    for (const of of missing) {
      const work = this.#begun.shift();

      if (work === undefined) {
        throw new Error(say("nothing began that should have"));
      }

      this.#works.set(of, work);
    }
  }

  #compareAnswers(say: (what: string) => string) {
    for (const [at, { run, answer }] of this.#waiting) {
      const end = this.#diary.find(
        (page) => page.what === "end" && page.of === run,
      );

      if (end?.what !== "end") {
        expect(answer, say("an answer")).toBe(null);
        continue;
      }

      expect(answer, say("an answer")).toBe(end.answer);
      this.#waiting.delete(at);
      this.#agents.delete(at);
    }
  }

  #compareOpen(say: (what: string) => string) {
    const describe = (of: number | null) => {
      const begin = this.#diary.find(
        (page) => page.what === "begin" && page.at === of,
      );

      if (begin?.what !== "begin") {
        return undefined;
      }

      return begin.action;
    };

    expect(this.#deed.question()?.action, say("the question")).toBe(
      describe(findQuestion(this.#diary)),
    );
    expect(this.#deed.last()?.action, say("the last")).toBe(
      describe(findLast(this.#diary, this.#plan.rules)),
    );
  }

  #compareButtons(say: (what: string) => string) {
    const read = (
      rule: ModelRule,
      given: Given,
      { isPerson }: { isPerson: boolean },
    ) => {
      const all = readGiven(this.#diary, rule, given, { isPerson });
      const state = readState(this.#diary, rule, all);

      return {
        state,
        isRunning:
          isWhole(rule, all) &&
          findRun(this.#diary, {
            action: rule.id,
            input: writeKey(rule, all),
            isAsked: rule.kind === "final",
          }) !== null,
      };
    };

    const rows = this.#deed.offers();

    expect(this.#deed.offers(), say("the menu")).toBe(rows);

    for (const [index, rule] of this.#plan.rules.entries()) {
      expect(rows[index], say("a row")).toMatchObject({
        id: rule.id,
        ...read(rule, {}, { isPerson: true }),
      });

      for (const given of this.#plan.given) {
        expect(
          this.#deed.do.x[rule.id.slice(2)]?.look(given),
          say("a button"),
        ).toMatchObject(read(rule, given, { isPerson: true }));
      }
    }

    expect(
      tools(this.#deed).map(({ name }) => name),
      say("what agents see"),
    ).toEqual(
      this.#plan.rules.flatMap((rule) => {
        const { state } = read(rule, {}, { isPerson: false });

        if (
          state === "denied" ||
          state === "absent" ||
          (state === "unclear" && rule.decides === "can")
        ) {
          return [];
        }

        return [rule.id.replace(".", "_")];
      }),
    );
  }
}
