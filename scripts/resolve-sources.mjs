import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { workspace } from "./packages.mjs";

// For a test that starts a program of its own: `node --import scripts/resolve-sources.mjs file.ts`. Node takes the types away by itself, and here it learns where the sources are, so that nobody tests a build of yesterday. The same as in vitest.config.ts.

const ENTRIES = {
  "@priemskiyyy/deed": "packages/core/src/index.ts",
  "@priemskiyyy/deed/agents": "packages/core/src/agents.ts",
  "@priemskiyyy/deed/testing": "packages/core/src/testing.ts",
  "@priemskiyyy/deed-cli": "packages/cli/src/index.ts",
};

registerHooks({
  resolve: (specifier, context, next) => {
    const entry = ENTRIES[specifier];

    if (entry !== undefined) {
      return next(pathToFileURL(path.join(workspace, entry)).href, context);
    }

    if (!specifier.startsWith("src/") || context.parentURL === undefined) {
      return next(specifier, context);
    }

    const importer = fileURLToPath(context.parentURL);
    const boundary = importer.lastIndexOf("/src/");

    if (boundary < 0) {
      return next(specifier, context);
    }

    const file = path.join(importer.slice(0, boundary), `${specifier}.ts`);

    if (!existsSync(file)) {
      return next(specifier, context);
    }

    return next(pathToFileURL(file).href, context);
  },
});
