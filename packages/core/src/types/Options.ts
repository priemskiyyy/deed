import type { Actions } from "src/types/Actions";
import type { Decision } from "src/types/Decision";
import type { DeedEvent } from "src/types/DeedEvent";
import type { IdOf } from "src/types/IdOf";
import type { QuestionOf } from "src/types/QuestionOf";
import type { ReasonOf } from "src/types/ReasonOf";
import type { WhoOf } from "src/types/WhoOf";

type Asked<One> = One extends unknown ? Omit<One, "answer"> : never;

/**
 * What a Deed is made of.
 *
 * @example
 * ```ts
 * const options: Options<typeof actions> = {
 *   who: () => session.user,
 *   watch: [session],
 *   actions,
 * };
 * ```
 */
export type Options<All extends Actions> = {
  actions: All;
  /** Whatever changes what somebody may do, or how it is called: a session, a cache, the language. */
  watch?: { subscribe: (listener: () => void) => () => void }[];
  /** The keys that somebody chose instead, such as in your settings. `null` takes them away. Every button, menu and list shows what comes back, so put whatever keeps them into `watch`. */
  keys?: (this: void, action: IdOf<All>, keys: string | null) => string | null;
  /** Asks a person. Without it, a component does with `useQuestion`. */
  confirm?: (
    this: void,
    question: Asked<QuestionOf<All>>,
  ) => boolean | Promise<boolean>;
  onEvent?: (this: void, event: DeedEvent<IdOf<All>, WhoOf<All>>) => void;
  /** What went wrong. No button and no menu breaks because of it. */
  onError?(this: void, error: unknown): void;
} & (unknown extends WhoOf<All>
  ? { who?: () => unknown }
  : { who: () => WhoOf<All> }) &
  ([ReasonOf<All>] extends [never]
    ? { explain?(this: void, reason: Decision): string }
    : {
        /** Words for each decision of a rule that is no yes, for people and for agents. */
        explain: (this: void, reason: ReasonOf<All>) => string;
      });
