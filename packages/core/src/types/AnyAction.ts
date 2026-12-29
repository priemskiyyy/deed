import type { Choice } from "src/types/Choice";
import type { Context } from "src/types/Context";
import type { Decision } from "src/types/Decision";
import type { ForAgents } from "src/types/internal/ForAgents";
import type { May } from "src/types/May";
import type { Schema } from "src/types/Schema";

/**
 * An action, whatever it needs and gives. Its functions are methods, because only a method accepts one that wants less than `unknown`.
 *
 * @example
 * ```ts
 * const isForPeople = ({ title }: AnyAction) => title !== undefined;
 * ```
 */
export type AnyAction = {
  title?: () => string;
  icon?: unknown;
  keywords?: () => string[];
  keys?: string;
  input?: Schema<object, unknown> | undefined;
  output?: Schema;
  can?(this: void, who: unknown): May<Decision>;
  when?(this: void, input: unknown, who: unknown): May<Decision>;
  choices?(this: void): Choice<object>[];
  run?(this: void, input: unknown, context: Context): unknown;
  undo?(this: void, input: unknown, result: unknown, context: Context): unknown;
} & ForAgents;
