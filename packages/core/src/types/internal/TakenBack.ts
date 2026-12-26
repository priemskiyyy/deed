/** Refuses an `undo` where there is nothing to take back, or where nobody can. */
export type TakenBack =
  { kind?: "change" } | { kind: "read" | "final"; undo?: never };
