import type { Kind } from "src/types/Kind";
import type { State } from "src/types/State";

/**
 * What a row, a button, a question and an agent have to say, asked of a diary: everything that happened, in order.
 *
 * Nothing is kept, and each answer reads the diary again. It shares no line with `Deed.ts`. Where the two disagree, one of them is wrong.
 */
export type Page =
  | { what: "who"; name: string }
  | { what: "odd"; value: string; isOdd: boolean }
  /** Whether anybody knows what this person may do. */
  | { what: "rights"; areKnown: boolean }
  | { what: "select"; at: number; fields: Given }
  | { what: "mount"; at: number; action: string }
  | { what: "leave"; of: number }
  /** A run, by the first who wanted it. */
  | { what: "begin"; at: number; action: string; input: string }
  | { what: "ask"; of: number }
  | { what: "work"; of: number }
  /** Whoever wanted the same, or a run that got its yes while somebody else did the same. */
  | { what: "join"; at: number; of: number }
  /** One who wanted a run gave up. */
  | { what: "quit"; of: number }
  | { what: "end"; of: number; answer: string }
  | { what: "back"; of: number }
  | { what: "reset" };

export type Given = { [name: string]: string | null };

export type ModelRule = {
  id: string;
  kind: Kind;
  fields: { name: string; isNullable: boolean }[];
  /** Whether a field that nobody asked for breaks it. */
  isStrict: boolean;
  owner: string | null;
  /** The rule that answers with a decision, and asks the rights first. */
  decides: "can" | "when" | null;
  hasRun: boolean;
  hasUndo: boolean;
};

/** What happened since the last person left. */
const readVisit = (diary: Page[]) =>
  diary.filter(
    (_, index) => !diary.slice(index).some(({ what }) => what === "reset"),
  );

const isStillThere = (diary: Page[], at: number) =>
  !diary.some((page) => page.what === "leave" && page.of === at);

const readWho = (diary: Page[]) =>
  diary.reduce((who, page) => {
    if (page.what !== "who") {
      return who;
    }

    return page.name;
  }, "ada");

const isOdd = (diary: Page[], value: string | null) =>
  diary.reduce((isSoFar, page) => {
    if (page.what !== "odd" || page.value !== value) {
      return isSoFar;
    }

    return page.isOdd;
  }, false);

const areRightsKnown = (diary: Page[]) =>
  diary.reduce((areSoFar, page) => {
    if (page.what !== "rights") {
      return areSoFar;
    }

    return page.areKnown;
  }, true);

/** The last who selected something wins, and whoever selected nothing said nothing. */
export const readSelection = (diary: Page[]) => {
  const said = diary.flatMap((page) => {
    if (page.what !== "select" || !isStillThere(diary, page.at)) {
      return [];
    }

    return Object.entries(page.fields);
  });

  return new Map(
    said.flatMap(([name, value]) => {
      if (value === null) {
        return [];
      }

      return [[name, value]];
    }),
  );
};

/** What an action gets: for a person also what is selected, where it asks for it. */
export const readGiven = (
  diary: Page[],
  { fields }: ModelRule,
  given: Given,
  { isPerson }: { isPerson: boolean },
): Given => {
  if (!isPerson) {
    return given;
  }

  const selected = Array.from(readSelection(diary)).filter(([one]) =>
    fields.some(({ name }) => name === one),
  );

  return { ...Object.fromEntries(selected), ...given };
};

/** The fields that it asks for, in one order. Two runs with the same are one run. */
export const writeKey = ({ fields }: ModelRule, given: Given) =>
  JSON.stringify(fields.map(({ name }) => [name, given[name]]));

/** Whether it is an input for this action at all. What is none is not the same as anything that runs. */
export const isWhole = ({ fields, isStrict }: ModelRule, given: Given) => {
  const isEnough = fields.every(({ name, isNullable }) => {
    const value = given[name];

    return value !== undefined && (value !== null || isNullable);
  });

  const isMore = Object.keys(given).some((one) =>
    fields.every(({ name }) => name !== one),
  );

  return isEnough && !(isStrict && isMore);
};

export const readState = (
  diary: Page[],
  rule: ModelRule,
  given: Given,
): State => {
  const { id, fields, owner, decides, hasRun } = rule;

  if (decides === "can" && !areRightsKnown(diary)) {
    return "unclear";
  }

  if (owner !== null && owner !== readWho(diary)) {
    return "denied";
  }

  const isMounted = diary.some(
    (page) =>
      page.what === "mount" &&
      page.action === id &&
      isStillThere(diary, page.at),
  );

  if (!hasRun && !isMounted) {
    return "absent";
  }

  if (!isWhole(rule, given)) {
    return "incomplete";
  }

  if (decides === "when" && !areRightsKnown(diary)) {
    return "unclear";
  }

  if (fields.some(({ name }) => isOdd(diary, given[name] ?? null))) {
    return "unfit";
  }

  return "ready";
};

/** The run that this one waits for since it got its yes, or itself. */
const followRun = (diary: Page[], at: number) => {
  const other = diary.find((page) => page.what === "join" && page.at === at);

  if (other?.what !== "join") {
    return at;
  }

  return other.of;
};

const isOver = (diary: Page[], at: number) =>
  diary.some((page) => page.what === "end" && page.of === followRun(diary, at));

const isWorkedOn = (diary: Page[], at: number) =>
  diary.some((page) => page.what === "work" && page.of === at);

const hasQuit = (diary: Page[], at: number) =>
  diary.some((page) => page.what === "quit" && page.of === at);

/** Nobody who wanted it is still there. */
export const isGivenUp = (diary: Page[], at: number): boolean =>
  hasQuit(diary, at) &&
  diary.every(
    (page) =>
      page.what !== "join" || page.of !== at || isGivenUp(diary, page.at),
  );

/** The run that somebody joins who wants the same, or `null`. Whoever has to be asked joins a question too, and nobody else waits for the answer of somebody else. */
export const findRun = (
  diary: Page[],
  {
    action,
    input,
    isAsked,
  }: { action: string; input: string; isAsked: boolean },
) => {
  const open = readVisit(diary).flatMap((page) => {
    if (
      page.what !== "begin" ||
      page.action !== action ||
      page.input !== input ||
      isOver(diary, page.at) ||
      isGivenUp(diary, page.at)
    ) {
      return [];
    }

    return [page.at];
  });

  const going = open.find((at) => isWorkedOn(diary, at));

  if (going !== undefined || !isAsked) {
    return going ?? null;
  }

  return open.at(0) ?? null;
};

/** The first who was asked, and got no answer. */
export const findQuestion = (diary: Page[]) => {
  const question = readVisit(diary).find(
    (page) =>
      page.what === "ask" &&
      !isOver(diary, page.of) &&
      !isGivenUp(diary, page.of) &&
      !isWorkedOn(diary, page.of) &&
      followRun(diary, page.of) === page.of,
  );

  if (question?.what !== "ask") {
    return null;
  }

  return question.of;
};

/** The last run that can be taken back: done since the last person left, begun since then too, and not taken back yet. */
export const findLast = (diary: Page[], rules: ModelRule[]) => {
  const visit = readVisit(diary);

  const canUndo = (at: number) =>
    visit.some(
      (page) =>
        page.what === "begin" &&
        page.at === at &&
        rules.some(({ id, hasUndo }) => id === page.action && hasUndo),
    );

  const last = visit
    .filter(
      (page) =>
        page.what === "end" &&
        page.answer === "done" &&
        canUndo(page.of) &&
        !visit.some((other) => other.what === "back" && other.of === page.of),
    )
    .at(-1);

  if (last?.what !== "end") {
    return null;
  }

  return last.of;
};
