import { outline } from "@priemskiyyy/deed/testing";
import { alignColumns } from "src/internal/alignColumns";
import type { Command } from "src/types/internal/Command";

const HEAD = ["action", "kind", "keys", "title", "what agents read"];

export const list: Command = {
  usage: "list",
  about: "Everything the app can do, and what agents see of it.",
  flags: [],
  run: async ({ config }) => {
    const { deed } = await config.create();
    const all = outline(deed);

    const rows = Object.entries(all).map(
      ([id, { kind, keys = "-", title = "-", agents }]) => [
        id,
        kind,
        keys,
        title,
        agents?.describe ?? "-",
      ],
    );

    return { value: all, lines: alignColumns([HEAD, ...rows]), isFine: true };
  },
};
