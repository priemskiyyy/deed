import type { Library } from "src/types/agents/Library";

/** For a schema whose library cannot be asked: an ArkType that was compiled ahead, or one that an app has put something of its own around. Nothing about it is a proof. What it writes about a type and about certain values still counts, because nothing else tells its shapes apart. */
export const SILENT: Library = {
  ask: () => "unclear",
  findChange: () => "filled",
};
