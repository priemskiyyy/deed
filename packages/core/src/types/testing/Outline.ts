import type { JsonSchema } from "src/types/agents/JsonSchema";
import type { Kind } from "src/types/Kind";

/**
 * Everything that an app can do, as text: for people, and for agents.
 *
 * @example
 * ```ts
 * const before: Outline = JSON.parse(await readFile("deed.lock.json", "utf8"));
 * ```
 */
export type Outline = {
  [action: string]: {
    title?: string;
    keys?: string;
    kind: Kind;
    canUndo: boolean;
    /** Only for what agents see. */
    agents?: {
      describe: string;
      isUntrusted: boolean;
      input: JsonSchema;
      /** Without it an agent hears only that it is done. */
      output?: JsonSchema;
    };
  };
};
