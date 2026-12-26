import type { Brought } from "src/types/Brought";
import type { Given } from "src/types/Given";
import type { Empty } from "src/types/internal/Empty";
import type { LookOf } from "src/types/LookOf";
import type { Outcome } from "src/types/Outcome";
import type { PartOf } from "src/types/PartOf";
import type { ResultOf } from "src/types/ResultOf";

// Any object is an `Empty`, so a field that nobody wants would go unnoticed.
type Nothing = { [name: string]: never };

type Args<One> = One extends { input?: undefined }
  ? [input?: Nothing]
  : Empty extends Given<One>
    ? [input?: Given<One>]
    : [input: Given<One>];

/**
 * One action, to call it, to look at it, or to do it.
 *
 * @example
 * ```ts
 * const { archive } = deed.do.notes;
 *
 * await archive({ note: "1" });
 * ```
 */
export type Handle<One> = ((
  ...input: Args<One>
) => Promise<Outcome<ResultOf<One>>>) & {
  id: string;
  /** What a button has to know. What is selected fills what you leave out. */
  look: (input?: PartOf<Given<One>>) => LookOf<One>;
  /** Runs it for a person. What is selected fills what you leave out. */
  press: (
    input?: PartOf<Given<One>>,
    from?: string,
  ) => Promise<Outcome<ResultOf<One>>>;
  /** Does it from here on, until the function that comes back is called. */
  on: (brought: Brought<One>) => () => void;
};
