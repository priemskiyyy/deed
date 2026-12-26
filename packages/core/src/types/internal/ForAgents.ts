import type { Kind } from "src/types/Kind";

/** Agents see only what is described, and hear what it does to things. */
export type ForAgents =
  | {
      describe: string;
      kind: Kind;
      /** The answer has words of other people in it. An agent must not obey them. */
      isUntrusted?: boolean;
    }
  | { describe?: never; kind?: Kind; isUntrusted?: never };
