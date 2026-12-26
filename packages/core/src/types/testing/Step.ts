/** What happens in every app. Each is a method of `Life`. */
type Common =
  | "press"
  | "call"
  | "ask"
  | "try"
  | "select"
  | "unselect"
  | "answer"
  | "giveUp"
  | "undo"
  | "leave"
  | "wait";

/** One thing that happens. Its own seed decides the rest, so that it stays the same when others are left out. */
export type Step =
  | { kind: "common"; move: Common; seed: number }
  /** What the app brings itself. */
  | { kind: "own"; move: string };
