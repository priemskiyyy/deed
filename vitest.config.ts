import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import type { Plugin } from "vitest/config";

const packages = fileURLToPath(new URL("packages", import.meta.url));

const entries: { [specifier: string]: string } = {
  "@priemskiyyy/deed": path.join(packages, "core/src/index.ts"),
  "@priemskiyyy/deed/agents": path.join(packages, "core/src/agents.ts"),
  "@priemskiyyy/deed/testing": path.join(packages, "core/src/testing.ts"),
  "@priemskiyyy/deed-cli": path.join(packages, "cli/src/index.ts"),
  "@priemskiyyy/deed-react": path.join(packages, "react/src/index.ts"),
};

// Tests run on the sources, so that nobody tests a build of yesterday. `src/Deed` belongs to the package whose `/src/` folder holds the importer.
const sources: Plugin = {
  name: "deed-package-sources",
  enforce: "pre",
  resolveId(specifier, importer) {
    const entry = entries[specifier];

    if (entry !== undefined) {
      return entry;
    }

    const boundary = importer?.lastIndexOf("/src/") ?? -1;

    if (!specifier.startsWith("src/") || boundary < 0) {
      return null;
    }

    const file = `${importer?.slice(0, boundary)}/${specifier}`;
    const extension = [".ts", ".tsx"].find((one) => existsSync(file + one));

    if (extension === undefined) {
      return null;
    }

    return file + extension;
  },
};

/** `DEED_OLDER=zod-4.2` runs the tests with the older version in `tools/zod-4.2`, see `testWithOlder.mjs`. */
const { DEED_OLDER: older = "" } = process.env;

const isOlderReact = older.startsWith("react-");

const find = (file: string) => fileURLToPath(new URL(file, import.meta.url));

const findOlder = (file: string) => find(`tools/${older}/node_modules/${file}`);

const OLDER_REACT = [
  {
    find: /^(react|react-dom)(?=$|\/)/,
    replacement: findOlder("$1"),
  },
  {
    // The other build of it requires the React beside it, and nobody can change that.
    find: "@testing-library/react",
    replacement: find(
      "node_modules/@testing-library/react/dist/@testing-library/react.esm.js",
    ),
  },
];

/** What is in a tool, by the first word of its name. */
const OLDER_SCHEMAS: { [tool: string]: string } = {
  arktype: "arktype",
  valibot: "@valibot/to-json-schema",
  zod: "zod",
};

const listAliases = () => {
  if (isOlderReact) {
    return OLDER_REACT;
  }

  const name = OLDER_SCHEMAS[older.split("-")[0] ?? ""];

  if (name === undefined) {
    return [];
  }

  return [{ find: name, replacement: findOlder(name) }];
};

export default defineConfig({
  plugins: [sources],
  resolve: {
    alias: listAliases(),
    dedupe: isOlderReact ? [] : ["react", "react-dom"],
  },
  test: {
    // Whoever imports React has to get the older one too.
    server: {
      deps: { inline: isOlderReact ? [/react/] : [] },
    },
    globals: false,
    allowOnly: false,
    restoreMocks: true,
    // The slowest takes two seconds, and more on a machine that is busy. Whatever waits for ever has to fail well before `mutate.mjs` gives up.
    testTimeout: 15_000,
    include: [
      "packages/**/src/**/*.test.{ts,tsx}",
      "{tests/agents,examples/notes}/src/**/*.test.ts",
    ],
    coverage: {
      provider: "v8",
      reportsDirectory: ".artifacts/coverage",
      include: ["packages/**/src/**/*.{ts,tsx}"],
      exclude: [
        "**/*.test.{ts,tsx}",
        "**/*.fixture.{ts,tsx}",
        "**/*.contracts.{ts,tsx}",
        "**/types/**",
        // They run in a process of their own (`deed.test.ts`), and nobody counts there.
        "packages/cli/src/deed.ts",
        "packages/cli/src/internal/createTerminal.ts",
      ],
      reporter: ["text", "json-summary"],
      thresholds: {
        lines: 100,
        statements: 100,
        functions: 100,
        branches: 100,
      },
    },
  },
});
