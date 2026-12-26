import type { Actions } from "src/types/Actions";
import type { Entry } from "src/types/Entry";
import type { Last } from "src/types/Last";
import type { Look } from "src/types/Look";
import type { Offer } from "src/types/Offer";
import type { Outcome } from "src/types/Outcome";
import type { Question } from "src/types/Question";
import type { Undone } from "src/types/Undone";
import type { Way } from "src/types/Way";

/**
 * A Deed, whatever it can do. What agents, tests and hooks need of one.
 *
 * @example
 * ```ts
 * const countOffers = (deed: AnyDeed) => deed.offers().length;
 * ```
 */
export type AnyDeed = {
  options: { actions: Actions; onError?: (error: unknown) => void };
  do: { [group: string]: { [name: string]: { id: string } } };
  known(this: void): Entry[];
  lookAs(this: void, id: string): Look;
  offers(this: void): Offer[];
  run(
    this: void,
    id: string,
    input?: unknown,
    way?: Way,
  ): Promise<Outcome | { status: "unknown" }>;
  select(this: void, selection: object): () => void;
  selected(this: void): object;
  question(this: void): Question | null;
  draw(this: void): () => void;
  last(this: void): Last | null;
  undo(this: void): Promise<Undone | null>;
  reset(this: void): void;
  refresh(this: void): void;
  subscribe(this: void, listener: () => void): () => void;
};
