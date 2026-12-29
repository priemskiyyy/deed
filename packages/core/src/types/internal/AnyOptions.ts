import type { Actions } from "src/types/Actions";
import type { Decision } from "src/types/Decision";
import type { DeedEvent } from "src/types/DeedEvent";
import type { Options } from "src/types/Options";
import type { Question } from "src/types/Question";

/** The options of a Deed, whatever its list is. What an app wrote for its own list only fits a method, and never hears of another one. */
export type AnyOptions = Omit<
  Options<Actions>,
  "keys" | "confirm" | "onEvent" | "explain"
> & {
  keys?(this: void, action: string, keys: string | null): string | null;
  confirm?(
    this: void,
    question: Omit<Question, "answer">,
  ): boolean | Promise<boolean>;
  onEvent?(this: void, event: DeedEvent): void;
  explain?(this: void, reason: Decision): string;
};
