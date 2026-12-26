/**
 * One row of the menu that needs no more questions.
 *
 * @example
 * ```ts
 * const dark: Choice<{ theme: "dark" }> = {
 *   id: "dark",
 *   title: "Use the dark theme",
 *   input: { theme: "dark" },
 * };
 * ```
 */
export type Choice<Input, Icon = unknown> = {
  /** Unlike the others of the same action. */
  id: string;
  title: string;
  input: Input;
  icon?: Icon;
  keywords?: string[];
};
