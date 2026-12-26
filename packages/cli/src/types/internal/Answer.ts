/** What a command found out, for people and for programs. */
export type Answer = {
  lines: string[];
  /** For `--json`. */
  value: unknown;
  /** Otherwise there is something to look at, and the process ends with 1. */
  isFine: boolean;
};
