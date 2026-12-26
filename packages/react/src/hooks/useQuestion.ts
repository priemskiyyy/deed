import { useEffect, useSyncExternalStore } from "react";
import { useProvided } from "src/hooks/internal/useProvided";
import type { RegisteredDeed } from "src/types/RegisteredDeed";

/** Nobody is asked on a server. */
const askNobody = () => null;

/**
 * Gives what a person is asked now, or `null`. Whoever calls it draws the question, so call it in one component that is always there. Without one, the answer is no.
 *
 * @example
 * ```tsx
 * const question = useQuestion();
 *
 * return (
 *   <Dialog isOpen={question !== null} onYes={() => question?.answer(true)}>
 *     {question?.title}
 *   </Dialog>
 * );
 * ```
 */
export const useQuestion = (): ReturnType<RegisteredDeed["question"]> => {
  const { subscribe, question, draw } = useProvided("useQuestion()");

  useEffect(() => draw(), [draw]);

  return useSyncExternalStore(subscribe, question, askNobody);
};
