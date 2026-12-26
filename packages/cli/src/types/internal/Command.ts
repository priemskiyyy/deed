import type { Config } from "src/types/Config";
import type { Answer } from "src/types/internal/Answer";
import type { Flags } from "src/types/internal/Flags";
import type { Lock } from "src/types/internal/Lock";
import type { Terminal } from "src/types/internal/Terminal";

export type Command = {
  usage: string;
  about: string;
  flags: (keyof Flags)[];
  /** `null` when everything was said on the way. */
  run: (given: {
    config: Config;
    flags: Flags;
    lock: Lock;
    terminal: Terminal;
  }) => Promise<Answer | null>;
};
