import { createServer } from "src/internal/createServer";
import { readTrust } from "src/internal/readTrust";
import type { Command } from "src/types/internal/Command";

export const mcp: Command = {
  usage: "mcp [--trust read|ask|free]",
  about:
    "Lets an agent on your machine try the app, over MCP. It is one new app with your stand-ins, so nothing real happens.",
  flags: ["trust"],
  run: async ({ config, flags, terminal }) => {
    const trust = readTrust(flags.trust);
    const { deed } = await config.create();

    await terminal.serve(() =>
      createServer(deed, {
        trust,
        log: (line) => {
          // An agent chooses the name that it calls, and one line is about one call.
          terminal.complain(line.replaceAll("\n", " "));
        },
      }),
    );

    return null;
  },
};
