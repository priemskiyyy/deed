import { parseArgs } from "node:util";
import { CommandError } from "src/internal/CommandError";
import { toMessage } from "src/internal/toMessage";

/** Takes apart what somebody typed. A word that nobody knows is a mistake, and not something to look over. */
export const readWords = (args: string[]) => {
  try {
    const { positionals, values } = parseArgs({
      args,
      allowPositionals: true,
      options: {
        check: { type: "boolean" },
        lives: { type: "string" },
        seed: { type: "string" },
        steps: { type: "string" },
        trust: { type: "string" },
        config: { type: "string" },
        json: { type: "boolean", default: false },
        help: { type: "boolean", default: false },
      },
    });

    const { config, json, help, check, lives, seed, steps, trust } = values;

    return {
      words: positionals,
      flags: { check, lives, seed, steps, trust },
      config,
      isJson: json,
      isHelp: help,
    };
  } catch (error) {
    throw new CommandError(toMessage(error), { cause: error });
  }
};
