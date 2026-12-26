import type { Question } from "src/types/Question";

/**
 * Answers a question without a screen: in a terminal, over MCP, or in a test. Only `true` is a yes.
 *
 * @example
 * ```ts
 * const confirm: Confirm = ({ title, from }) => ask(`${from} wants: ${title}. Yes?`);
 * ```
 */
export type Confirm = (
  question: Omit<Question, "answer">,
) => boolean | Promise<boolean>;
