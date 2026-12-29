import type { Json } from "src/types/agents/Json";

/**
 * What an agent hears. Never what broke, and never a field that `output` does not name.
 *
 * @example
 * ```ts
 * const isWorthRepeating = ({ status }: Said) => status === "invalid";
 * ```
 */
export type Said =
  | { status: "done"; result?: Json }
  /** `selected` is what the action asks for and a person has on the screen. The agent has to name it. */
  | { status: "invalid"; issues: string[]; selected?: { [name: string]: Json } }
  | { status: "denied"; why: string }
  | { status: "unfit"; why: string }
  /** Nobody knows yet. It may be tried again later. */
  | { status: "unclear"; why: string }
  | { status: "refused"; why: string }
  | { status: "absent" }
  | { status: "failed" }
  | { status: "unknown" };
