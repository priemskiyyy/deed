import type { AnyAction } from "src/types/AnyAction";
import type { Decision } from "src/types/Decision";
import type { Read } from "src/types/internal/Read";
import type { Verdict } from "src/types/internal/Verdict";

/** What has to be known about an action to say whether it can be done. */
export type Judged = {
  action: AnyAction;
  /** Whoever is here, or why nobody knows. */
  person: { isKnown: true; who: unknown } | { isKnown: false };
  run: Extract<Verdict, { state: "ready" }>["run"] | undefined;
  read: Read;
  /** Words for a decision that is no yes. */
  explain: (reason: Decision) => string;
  report: (error: unknown) => void;
};
