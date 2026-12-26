import { compareOutlines, outline } from "@priemskiyyy/deed/testing";
import type { Difference } from "@priemskiyyy/deed/testing";
import { CommandError } from "src/internal/CommandError";
import { readLock } from "src/internal/readLock";
import type { Command } from "src/types/internal/Command";

const FILE = "deed.lock.json";

const listLines = (
  found: Difference[],
  { weight, mark }: { weight: Difference["weight"]; mark: string },
) =>
  found.flatMap((one) => {
    if (one.weight !== weight) {
      return [];
    }

    return [`${mark} ${one.what}`];
  });

/** Whatever gives agents more comes first, because somebody has to look at it. */
const sayAll = (found: Difference[]) => [
  ...listLines(found, { weight: "more", mark: "!" }),
  ...listLines(found, { weight: "other", mark: " " }),
];

export const lock: Command = {
  usage: "lock [--check]",
  about: `Writes what agents see and may do into ${FILE}. With --check it only compares, and ends with 1 when something changed. "!" is what gives agents more.`,
  flags: ["check"],
  run: async ({ config, flags, lock: file }) => {
    const { deed } = await config.create();
    const now = outline(deed);
    const before = readLock(file.read());

    if (flags.check === true && before === null) {
      throw new CommandError(
        `there is no ${FILE}. Run \`deed lock\`, read it, and commit it.`,
      );
    }

    const found = compareOutlines(before ?? {}, now);

    if (found.length === 0) {
      return { value: found, lines: ["Nothing changed."], isFine: true };
    }

    if (flags.check === true) {
      return {
        value: found,
        lines: [
          ...sayAll(found),
          `Read it, run \`deed lock\`, and commit ${FILE}.`,
        ],
        isFine: false,
      };
    }

    file.write(`${JSON.stringify(now, null, 2)}\n`);

    return {
      value: found,
      lines: [...sayAll(found), `Written to ${FILE}. Commit it.`],
      isFine: true,
    };
  },
};
