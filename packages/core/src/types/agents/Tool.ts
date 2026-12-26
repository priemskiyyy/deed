import type { Call } from "src/types/agents/Call";
import type { JsonSchema } from "src/types/agents/JsonSchema";
import type { ObjectSchema } from "src/types/agents/ObjectSchema";
import type { Said } from "src/types/agents/Said";
import type { Kind } from "src/types/Kind";

/**
 * One action as an agent sees it, in no protocol yet.
 *
 * @example
 * ```ts
 * const list = tools(deed).map(({ name, description }: Tool) => `${name}: ${description}`);
 * ```
 */
export type Tool = {
  /** `notes_archive`. */
  name: string;
  title: string | undefined;
  description: string;
  inputSchema: ObjectSchema;
  /** What `result` looks like. `undefined` where an agent hears only that it is done. */
  outputSchema: JsonSchema | undefined;
  kind: Kind;
  isUntrusted: boolean;
  /** Whether a person has to say yes before it runs. For whatever asks by itself, such as `toolApproval` of the AI SDK. */
  isAsked: boolean;
  /** Never throws. */
  run: (input: unknown, options?: Call) => Promise<Said>;
};
