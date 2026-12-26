import { Console } from "node:console";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import nodeModule from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { CommandError } from "src/internal/CommandError";
import { createResolve } from "src/internal/createResolve";
import { readAliases } from "src/internal/readAliases";
import { toMessage } from "src/internal/toMessage";
import type { Lock } from "src/types/internal/Lock";
import type { Terminal } from "src/types/internal/Terminal";

const NAMES = ["ts", "mts", "js", "mjs"].map((end) => `deed.config.${end}`);

const findConfig = (folder: string, names: string[]) =>
  names
    .map((name) => path.resolve(folder, name))
    .find((file) => existsSync(file));

const importConfig = async (file: string) => {
  // Bun reads the tsconfig itself. It has no such hooks, and would not even import their name.
  if (process.versions["bun"] === undefined) {
    const aliases = readAliases(path.dirname(file));

    nodeModule.registerHooks({ resolve: createResolve(aliases) });
  }

  try {
    const exported: unknown = await import(pathToFileURL(file).href);

    return exported;
  } catch (error) {
    throw new CommandError(
      `${path.basename(file)} cannot be loaded: ${toMessage(error)}\nIf your app needs more than Node to run, such as tsx, say so: NODE_OPTIONS="--import tsx" npx deed ...`,
      { cause: error },
    );
  }
};

const createLock = (folder: string): Lock => {
  const file = path.join(folder, "deed.lock.json");

  return {
    read: () => {
      if (!existsSync(file)) {
        return null;
      }

      return readFileSync(file, "utf8");
    },
    write: (text) => {
      writeFileSync(file, text);
    },
  };
};

/** The real terminal, and the app in this folder. */
export const createTerminal = (folder: string): Terminal => ({
  say: (line) => {
    process.stdout.write(`${line}\n`);
  },
  complain: (line) => {
    process.stderr.write(`${line}\n`);
  },
  load: async (wanted) => {
    const file = findConfig(folder, wanted === undefined ? NAMES : [wanted]);

    if (file === undefined) {
      throw new CommandError(
        `there is no ${wanted ?? "deed.config.ts"} in this folder. \`deed --help\` shows one.`,
      );
    }

    // A program or an agent reads what stands on stdout, and an app may log whatever it wants.
    globalThis.console = new Console(process.stderr, process.stderr);

    return {
      exported: await importConfig(file),
      lock: createLock(path.dirname(file)),
    };
  },
  serve: async (create) => {
    const server = serveStdio(create);

    await new Promise((resolve) => {
      process.stdin.once("close", resolve);
    });
    await server.close();
  },
});
