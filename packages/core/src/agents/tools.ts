import { listTools } from "src/agents/listTools";
import type { Tool } from "src/types/agents/Tool";
import type { AnyDeed } from "src/types/AnyDeed";
import type { ToolsOptions } from "src/types/internal/ToolsOptions";

/**
 * What an agent may use now, in no protocol yet. It sees what is described, and never what `can` forbids, or what `can` does not know yet.
 *
 * @example
 * ```ts
 * for (const { name, run } of tools(deed, { trust: "read" })) {
 *   assistant.add(name, (input) => run(input));
 * }
 * ```
 */
export const tools = (deed: AnyDeed, options?: ToolsOptions): Tool[] =>
  listTools(deed, options).flatMap(({ state, tool }) => {
    if (state === "unclear") {
      return [];
    }

    return [tool];
  });
