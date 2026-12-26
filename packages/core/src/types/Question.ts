/**
 * What a person is asked. Whoever draws it answers once, and every further answer does nothing.
 *
 * @example
 * ```tsx
 * const Asked = ({ title, answer }: Question) => (
 *   <Dialog title={title} onYes={() => answer(true)} onNo={() => answer(false)} />
 * );
 * ```
 */
export type Question<Id extends string = string, Input = unknown> = {
  action: Id;
  title: string;
  input: Input;
  /** Who wants it: `button`, `webmcp`, or what you wrote. */
  from: string;
  answer: (isYes: boolean) => void;
};
