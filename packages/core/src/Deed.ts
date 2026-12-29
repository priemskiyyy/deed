import { DeedError } from "src/DeedError";
import { Askers } from "src/internal/Askers";
import { bindMethods } from "src/internal/bindMethods";
import { createDeferred } from "src/internal/createDeferred";
import { createHandles } from "src/internal/createHandles";
import { Pile } from "src/internal/Pile";
import { Questions } from "src/internal/Questions";
import { report } from "src/internal/report";
import { Visit } from "src/internal/Visit";
import { explainNo } from "src/rules/explainNo";
import { fingerprint } from "src/rules/fingerprint";
import { isAsked } from "src/rules/isAsked";
import { judge } from "src/rules/judge";
import { keepRows } from "src/rules/keepRows";
import { listEntries } from "src/rules/listEntries";
import { listFields } from "src/rules/listFields";
import { nameRun } from "src/rules/nameRun";
import { nameValue } from "src/rules/nameValue";
import { readActions } from "src/rules/readActions";
import { readValue } from "src/rules/readValue";
import type { Actions } from "src/types/Actions";
import type { AnyAction } from "src/types/AnyAction";
import type { Brought } from "src/types/Brought";
import type { Decision } from "src/types/Decision";
import type { DeedEvent } from "src/types/DeedEvent";
import type { Do } from "src/types/Do";
import type { Entry } from "src/types/Entry";
import type { IconOf } from "src/types/IconOf";
import type { IdOf } from "src/types/IdOf";
import type { AnyHandle } from "src/types/internal/AnyHandle";
import type { AnyOptions } from "src/types/internal/AnyOptions";
import type { Judged } from "src/types/internal/Judged";
import type { Read } from "src/types/internal/Read";
import type { Row } from "src/types/internal/Row";
import type { Run } from "src/types/internal/Run";
import type { Verdict } from "src/types/internal/Verdict";
import type { Last } from "src/types/Last";
import type { Look } from "src/types/Look";
import type { Offer } from "src/types/Offer";
import type { Options } from "src/types/Options";
import type { Outcome } from "src/types/Outcome";
import type { QuestionOf } from "src/types/QuestionOf";
import type { SelectionOf } from "src/types/SelectionOf";
import type { Undone } from "src/types/Undone";
import type { Way } from "src/types/Way";
import type { WhoOf } from "src/types/WhoOf";

type Person = Judged["person"];

/** One run of one action, from the first question to the last answer. */
type Task = {
  entry: Entry;
  read: Read;
  way: Way;
  visit: Visit;
  /** What it goes by. */
  names: string[];
  run: Run;
};

/** What a row says, whether it can be pressed or not. */
type Head = {
  id: string;
  title: string;
  keys: string | null;
  icon: unknown;
  keywords: string[];
};

type Ready = Extract<Verdict, { state: "ready" }>;

/**
 * Everything an app can do, once: for the menu, the keys, the buttons, code
 * and agents. One Deed is for one person. It draws nothing, listens to no key,
 * and after it was made no run ever throws.
 *
 * @example
 * ```ts
 * export const deed = new Deed({
 *   who: () => session.user,
 *   watch: [session, cache],
 *   actions: {
 *     notes: {
 *       archive: action({
 *         title: () => "Archive",
 *         input: z.object({ note: z.string() }),
 *         can: (user: User) => user.isOwner || "Only the owner can do this",
 *         run: ({ note }) => api.archive(note),
 *         undo: ({ note }) => api.restore(note),
 *       }),
 *     },
 *   },
 * });
 *
 * await deed.do.notes.archive({ note: "1" });
 * ```
 */
export class Deed<All extends Actions = Actions> {
  /** What this one was made of. */
  options: Options<All>;
  /** Every action, by its group and its name. */
  do: Do<All>;
  /** The same, for whatever its list is. */
  #options: AnyOptions;
  #entries: Map<string, Entry>;
  #brought = new Map<string, Pile<Brought<AnyAction>>>();
  #selections = new Pile<object>();
  #listeners = new Pile<() => void>();
  #questions: Questions;
  #visit = new Visit();
  #fields = new Map<string, Set<string> | null>();
  #rows: Row[] = [];
  #offers: Offer[] = [];
  #isOld = true;
  #stopWatching: (() => void)[] = [];

  constructor(options: Options<All>) {
    this.options = options;
    this.#options = options;
    this.#entries = readActions(options.actions);
    this.#questions = new Questions({
      onChange: () => {
        this.refresh();
      },
      report: this.#report,
    });
    this.do = createHandles(options.actions, this.#entries, (entry) =>
      this.#createHandle(entry),
    );

    // The types promise it with `this: void`, and React needs it for `deed.subscribe`.
    bindMethods(this, Deed);
  }

  /**
   * Runs an action by its name, for whatever only knows names: a link, a quick
   * action, Siri, an agent. It has to name everything. What is selected counts
   * only for people.
   */
  run(
    this: void,
    id: IdOf<All> | (string & {}),
    input?: unknown,
    way?: Way,
  ): Promise<Outcome | { status: "unknown" }>;
  run(
    id: string,
    input: unknown = {},
    way: Way = { from: "code" },
  ): Promise<Outcome | { status: "unknown" }> {
    const entry = this.#entries.get(id);

    if (entry === undefined) {
      return Promise.resolve({ status: "unknown" });
    }

    return this.#run(entry, input, way);
  }

  /**
   * Says what is selected on the screen, until the function that comes back is
   * called. Whatever needs a `note` gets this one. The last one wins, and a
   * `null` selects nothing.
   */
  select(this: void, selection: SelectionOf<All>): () => void;
  select(selection: SelectionOf<All>) {
    return this.#put(this.#selections, selection);
  }

  selected(this: void): SelectionOf<All>;
  selected() {
    return Object.fromEntries(this.#listSelected());
  }

  /**
   * The rows of the menu, in your order: every action with a title, and a row
   * for each choice. The same array for as long as it says the same, and the
   * same row too.
   */
  offers(this: void): Offer<IdOf<All>, IconOf<All>>[];
  offers() {
    // While nobody listens, nobody hears what changed either.
    if (!this.#isOld && this.#listeners.size > 0) {
      return this.#offers;
    }

    // Before it looks, because what it looks at may change by that.
    this.#isOld = false;

    const rows = keepRows(this.#rows, this.#createRows());

    if (rows !== this.#rows) {
      this.#rows = rows;
      this.#offers = rows.map(({ offer }) => offer);
    }

    return this.#offers;
  }

  /** The last thing that can be taken back, also what an agent did. The same object for as long as it is the last. */
  last(this: void): Last<IdOf<All>> | null;
  last() {
    return this.#visit.lastStep;
  }

  /** Takes the last thing back, or answers `null` when there is none. */
  undo(this: void): Promise<Undone | null>;
  async undo() {
    const step = this.#visit.lastStep;

    if (step === null) {
      return null;
    }

    return step.undo();
  }

  /**
   * Somebody else is here now. Nobody takes back what the last one did, answers
   * for them, or hears what they still wait for.
   */
  reset(this: void): void;
  reset() {
    this.#visit = new Visit();
    this.#questions.refuseAll();
    this.refresh();
  }

  /** What a person is asked now, or `null`. */
  question(this: void): QuestionOf<All> | null;
  question(): unknown {
    return this.#questions.current;
  }

  /** For whoever draws the question, until the function that comes back is called. Once the last one is gone, the answer is no. */
  draw(this: void): () => void;
  draw() {
    return this.#questions.draw();
  }

  /** Something outside changed. What is in `watch` says it by itself. */
  refresh(this: void): void;
  refresh() {
    this.#isOld = true;

    this.#listeners.visit((listener) => {
      try {
        listener();
      } catch (error) {
        this.#report(error);
      }
    });
  }

  /** Hears whenever a row, a button or a question may say something else. */
  subscribe(this: void, listener: () => void): () => void;
  subscribe(listener: () => void) {
    if (this.#listeners.size === 0) {
      this.#stopWatching = (this.#options.watch ?? []).map((one) =>
        one.subscribe(this.refresh),
      );

      // Nobody heard what changed before.
      this.#isOld = true;
    }

    const leave = this.#listeners.add(listener);

    return () => {
      if (!leave() || this.#listeners.size > 0) {
        return;
      }

      for (const stop of this.#stopWatching) {
        stop();
      }
    };
  }

  /** The same actions for somebody else. On a server, one for each request. Nothing is shared. */
  for(this: void, who: WhoOf<All>): Deed<All>;
  for(who: unknown): unknown {
    return new Deed<Actions>({ ...this.#options, who: () => who, watch: [] });
  }

  /** Every action with its name, also those that nobody may do now. For tools of your own. */
  known(this: void): Entry[];
  known() {
    return Array.from(this.#entries.values());
  }

  /** How an action looks to an agent. It says only later what it wants to do it with, so `when` is not asked. */
  lookAs(this: void, id: string): Look;
  lookAs(id: string) {
    const entry = this.#entries.get(id);

    if (entry === undefined) {
      return { state: "absent", why: null, isRunning: false };
    }

    const { when: _, ...action } = entry.action;

    return this.#look({ ...entry, action }, {}, this.#readPerson());
  }

  /** Pressed twice, it is still one. */
  #run(entry: Entry, input: unknown, way: Way) {
    const { kind, input: schema } = entry.action;
    const read = readValue(schema, input);
    const names = nameRun(entry, input, read);
    const visit = this.#visit;
    const willAsk = isAsked({ kind, isWanted: way.isAsked === true });

    const running = visit.findRun(names, {
      isAsked: willAsk,
      confirm: way.confirm,
    });

    if (running !== undefined) {
      running.askers.add(way.signal);

      return running.outcome;
    }

    const askers = new Askers();
    const { promise, resolve } = createDeferred<Outcome>();

    const run: Run = {
      askers,
      outcome: promise,
      isDoing: !willAsk,
      confirm: way.confirm,
    };

    askers.add(way.signal);

    // Before it begins, because whatever it does at once may already look at it.
    if (!askers.signal.aborted) {
      visit.begin(names, run);
    }

    // Whoever comes now begins again, instead of waiting for what was given up.
    askers.signal.addEventListener("abort", () => {
      visit.end(names, run);
      this.refresh();
    });

    const person = this.#readPerson();

    const finish = (outcome: Outcome) => {
      askers.end();
      visit.end(names, run);
      this.#tell({
        type: "run",
        action: entry.id,
        who: person.isKnown ? person.who : undefined,
        from: way.from,
        input: read.status === "right" ? read.value : input,
        outcome,
      });
      this.refresh();

      return outcome;
    };

    resolve(this.#act({ entry, read, way, visit, names, run }).then(finish));
    this.refresh();

    return promise;
  }

  async #act(task: Task): Promise<Outcome> {
    const { entry, read, way, visit, names, run } = task;
    const { signal } = run.askers;

    if (signal.aborted) {
      return { status: "refused" };
    }

    if (read.status === "waiting") {
      this.#report(read.error);

      return { status: "failed", error: read.error };
    }

    const verdict = this.#judge(entry, read, this.#readPerson());

    if (verdict.state !== "ready") {
      return explainNo(verdict);
    }

    if (run.isDoing) {
      return this.#perform(task, verdict);
    }

    const asked = nameValue(verdict.input);

    const isYes = await this.#questions.ask(
      {
        action: entry.id,
        title: this.#readTitle(entry),
        input: verdict.input,
        from: way.from,
      },
      signal,
      way.confirm ?? this.#options.confirm,
    );

    if (!isYes || signal.aborted || visit !== this.#visit) {
      return { status: "refused" };
    }

    // Whoever sent it still has it, and the yes was for what it was then.
    if (asked === null || nameValue(verdict.input) !== asked) {
      return { status: "unfit", why: "It has changed since you were asked" };
    }

    // Somebody took a while to answer, so the rules are asked again.
    const now = this.#judge(entry, read, this.#readPerson());

    if (now.state !== "ready") {
      return explainNo(now);
    }

    // And a person may have pressed the button meanwhile, instead of an answer.
    const other = visit.findRun(names, { isAsked: false });

    if (other !== undefined) {
      other.askers.add(signal);

      return other.outcome;
    }

    run.isDoing = true;

    return this.#perform(task, now);
  }

  async #perform(task: Task, { who, input, run }: Ready): Promise<Outcome> {
    const { way } = task;
    const { signal } = task.run.askers;

    try {
      const result = await run(input, { who, signal, from: way.from });

      return {
        status: "done",
        result,
        undo: this.#createUndo(task, { who, input, result }),
      };
    } catch (error) {
      this.#report(error);

      return { status: "failed", error };
    }
  }

  #createUndo(
    { entry, way, visit }: Task,
    { who, input, result }: { who: unknown; input: unknown; result: unknown },
  ) {
    const { action, id } = entry;

    if (action.undo === undefined || visit !== this.#visit) {
      return null;
    }

    const attempt = async (): Promise<Undone> => {
      try {
        // Whoever gave up the run did not give up this one.
        const { signal } = new AbortController();

        await action.undo?.(input, result, { who, signal, from: way.from });

        return { status: "done" };
      } catch (error) {
        this.#report(error);

        return { status: "failed", error };
      }
    };

    const take = async (): Promise<Undone> => {
      if (visit !== this.#visit) {
        return {
          status: "failed",
          error: new DeedError({
            code: "SOMEBODY_ELSE",
            message: `somebody else did "${id}", and only they can take it back.`,
          }),
        };
      }

      const outcome = await attempt();

      if (outcome.status === "done") {
        visit.removeStep(step);
      }

      this.#tell({
        type: "undo",
        action: id,
        who,
        from: "undo",
        input,
        outcome,
      });
      this.refresh();

      return outcome;
    };

    let going: Promise<Undone> | null = null;

    const step: Last = {
      action: id,
      title: this.#readTitle(entry),
      undo: () => {
        if (going !== null) {
          return going;
        }

        going = take().then((outcome) => {
          // What failed can be tried again.
          if (outcome.status === "failed") {
            going = null;
          }

          return outcome;
        });

        return going;
      },
    };

    visit.addStep(step);

    return step.undo;
  }

  #look(entry: Entry, input: object, person: Person): Look {
    const read = readValue(entry.action.input, input);

    const verdict = this.#judge(entry, read, person);

    // Whether a press would do nothing new. What only an agent is asked about does not hold up a button.
    const isRunning =
      this.#visit.isBusy &&
      this.#visit.findRun(nameRun(entry, input, read), {
        isAsked: isAsked({ kind: entry.action.kind, isWanted: false }),
      }) !== undefined;

    if (
      verdict.state === "denied" ||
      verdict.state === "unfit" ||
      verdict.state === "unclear"
    ) {
      return { state: verdict.state, why: verdict.why, isRunning };
    }

    return { state: verdict.state, why: null, isRunning };
  }

  #judge(entry: Entry, read: Read, person: Person) {
    return judge({
      action: entry.action,
      person,
      run: this.#findRun(entry),
      read,
      explain: this.#explain,
      report: this.#report,
    });
  }

  /** The last component that does it, or the action itself. */
  #findRun({ id, action }: Entry) {
    return (
      this.#listBrought(id)
        .flatMap(({ run }) => run ?? [])
        .at(-1) ?? action.run
    );
  }

  #findChoices({ id, action }: Entry) {
    return (
      this.#listBrought(id)
        .flatMap(({ choices }) => choices ?? [])
        .at(-1) ?? action.choices
    );
  }

  #listBrought(id: string) {
    return this.#brought.get(id)?.list() ?? [];
  }

  #readPerson(): Person {
    try {
      return { isKnown: true, who: this.#options.who?.() };
    } catch (error) {
      this.#report(error);

      return { isKnown: false };
    }
  }

  #readTitle({ id, action }: Entry) {
    const { title, describe = id } = action;

    try {
      return title?.() ?? describe;
    } catch (error) {
      this.#report(error);

      return id;
    }
  }

  #readKeys({ id, action }: Entry) {
    const { keys = null } = action;
    const { keys: choose } = this.#options;

    if (choose === undefined) {
      return keys;
    }

    try {
      return choose(id, keys);
    } catch (error) {
      this.#report(error);

      return keys;
    }
  }

  #listSelected() {
    return this.#selections
      .list()
      .flatMap((selection) => listEntries(selection))
      .filter(([, value]) => value !== null && value !== undefined);
  }

  /** Only for people. An agent has to name the thing. */
  #fill({ id, action }: Entry, input: object = {}) {
    const given = listEntries(input).filter(([, value]) => value !== undefined);

    if (action.input === undefined || this.#selections.size === 0) {
      return Object.fromEntries(given);
    }

    const known = this.#fields.get(id);
    // `null` is an answer as well: nobody knows its fields.
    const fields = known === undefined ? listFields(action.input) : known;

    this.#fields.set(id, fields);

    // What it does not ask for would break a strict schema.
    const selected = this.#listSelected().filter(
      ([name]) => fields === null || fields.has(name),
    );

    return Object.fromEntries([...selected, ...given]);
  }

  #createRows() {
    const person = this.#readPerson();

    return this.known().flatMap((entry): Row[] => {
      const { title, icon } = entry.action;

      if (title === undefined) {
        return [];
      }

      const keywords = this.#attempt(() => entry.action.keywords?.() ?? []);
      const choices = this.#findChoices(entry);

      const create = (row: Head, input: object = {}): Row => ({
        input: fingerprint(input),
        offer: {
          ...row,
          ...this.#look(entry, this.#fill(entry, input), person),
          action: entry.id,
          group: entry.group,
          run: () =>
            this.#run(entry, this.#fill(entry, input), { from: "menu" }),
        },
      });

      if (choices === undefined) {
        return [
          create({
            id: entry.id,
            title: this.#readTitle(entry),
            keys: this.#readKeys(entry),
            icon,
            keywords,
          }),
        ];
      }

      return this.#attempt(choices).map((choice) =>
        create(
          {
            id: `${entry.id}:${choice.id}`,
            title: choice.title,
            keys: null,
            icon: choice.icon ?? icon,
            keywords: [...keywords, ...(choice.keywords ?? [])],
          },
          choice.input,
        ),
      );
    });
  }

  /** A list that breaks is empty, and the rest of the menu stays. */
  #attempt<Item>(list: () => Item[]) {
    try {
      return list();
    } catch (error) {
      this.#report(error);

      return [];
    }
  }

  #createHandle(entry: Entry): AnyHandle {
    const { id, action } = entry;

    return Object.assign(
      (input: unknown = {}) => this.#run(entry, input, { from: "code" }),
      {
        id,
        look: (input?: object) => ({
          ...this.#look(entry, this.#fill(entry, input), this.#readPerson()),
          title: this.#readTitle(entry),
          keys: this.#readKeys(entry),
          icon: action.icon,
        }),
        press: (input?: object, from = "button") =>
          this.#run(entry, this.#fill(entry, input), { from }),
        on: (brought: Brought<AnyAction>) => {
          const all = this.#brought.get(id) ?? new Pile();

          this.#brought.set(id, all);

          return this.#put(all, brought);
        },
      },
    );
  }

  #put<Item>(pile: Pile<Item>, item: Item) {
    const leave = pile.add(item);

    this.refresh();

    return () => {
      leave();
      this.refresh();
    };
  }

  #tell(event: DeedEvent<IdOf<Actions>>) {
    try {
      this.#options.onEvent?.(event);
    } catch (error) {
      this.#report(error);
    }
  }

  #explain = (reason: Decision) => {
    const { explain } = this.#options;

    if (explain === undefined) {
      throw new DeedError({
        code: "WRONG_LIST",
        message:
          "a rule answered with a decision, and nobody has words for it. Give the Deed an `explain`.",
      });
    }

    return explain(reason);
  };

  #report = (error: unknown) => {
    report(this.#options, error);
  };
}
