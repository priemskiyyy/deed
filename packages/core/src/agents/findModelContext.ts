import { isRecord } from "src/internal/isRecord";
import type { ModelContext } from "src/types/agents/ModelContext";

const isModelContext = (value: unknown): value is ModelContext =>
  isRecord(value) && typeof value["registerTool"] === "function";

/** What the browser has for agents, or nothing. There is no page on a server and on a phone. */
export const findModelContext = () => {
  const page: unknown = Reflect.get(globalThis, "document");

  if (!isRecord(page) || !isModelContext(page["modelContext"])) {
    return undefined;
  }

  return page["modelContext"];
};
