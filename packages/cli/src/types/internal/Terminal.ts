import type { Server } from "@modelcontextprotocol/server";
import type { Lock } from "src/types/internal/Lock";

/** Everything that a command has to do with the world outside. */
export type Terminal = {
  /** A line that was asked for. */
  say: (line: string) => void;
  /** A line about what went wrong, or about what goes on. */
  complain: (line: string) => void;
  /** Imports the config of the app: this file, or the `deed.config` of the folder. */
  load: (
    file: string | undefined,
  ) => Promise<{ exported: unknown; lock: Lock }>;
  /** Talks to whoever started the command, until they go. */
  serve: (create: () => Server) => Promise<void>;
};
