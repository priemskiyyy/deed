import type { AnyAction } from "src/types/AnyAction";
import type { Decision } from "src/types/Decision";

type AnswerOf<Rule> = Rule extends (...given: never) => infer Answer
  ? Extract<Answer, Decision>
  : never;

/** What the rules of one action decide, apart from `true` and words. Of `AnyAction` nobody knows it. */
export type DecidedIn<One> = AnyAction extends One
  ? never
  : One extends { can?: infer Can; when?: infer When }
    ? AnswerOf<Can> | AnswerOf<When>
    : never;
