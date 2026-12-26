import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { workspace } from "./packages.mjs";

// Runs some of the tests with an older version of a package, from `tools`. The configuration of Vitest puts it in place of the newest one.

const readVersion = (tool, name) => {
  const { version } = JSON.parse(
    readFileSync(
      path.join(workspace, `tools/${tool}/node_modules/${name}/package.json`),
      "utf8",
    ),
  );

  return version;
};

export const testWithOlder = (tool, name, tests) => {
  const version = readVersion(tool, name);

  const { status, error, stdout, stderr } = spawnSync(
    process.execPath,
    [path.join(workspace, "node_modules/vitest/vitest.mjs"), "run", ...tests],
    {
      cwd: workspace,
      encoding: "utf8",
      env: { ...process.env, DEED_OLDER: tool },
    },
  );

  if (status !== 0) {
    console.error(`With ${name} ${version}:`, error ?? `${stdout}\n${stderr}`);
    process.exit(1);
  }

  return version;
};
