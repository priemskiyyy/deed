import type { Trust } from "src/types/agents/Trust";

export type ToolsOptions = {
  /** What agents may do. */
  trust?: Trust;
  /** Who wants it. A person reads it in the question, and your log keeps it. */
  from?: string;
};
