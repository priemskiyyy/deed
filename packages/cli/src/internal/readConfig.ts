import { CommandError } from "src/internal/CommandError";
import { isRecord } from "src/internal/isRecord";
import type { Config } from "src/types/Config";

const isConfig = (value: unknown): value is Config =>
  isRecord(value) && typeof value["create"] === "function";

/** What a `deed.config` exports. */
export const readConfig = (exported: unknown) => {
  if (isRecord(exported) && isConfig(exported["default"])) {
    return exported["default"];
  }

  throw new CommandError(
    "the config exports no app. Write: export default config({ create: createApp });",
  );
};
