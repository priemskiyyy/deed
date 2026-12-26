import { attack as attackApp } from "@priemskiyyy/deed/testing";
import type { Command } from "src/types/internal/Command";

export const attack: Command = {
  usage: "attack",
  about:
    "Does every action in a new app, and says where it is not what it says it is.",
  flags: [],
  run: async ({ config: { create, inputs = {} } }) => {
    const found = await attackApp(create, { inputs });

    if (found.length === 0) {
      return {
        value: found,
        lines: ["Every action is what it says it is."],
        isFine: true,
      };
    }

    return { value: found, lines: found, isFine: false };
  },
};
