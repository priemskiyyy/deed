#!/usr/bin/env node
import { createTerminal } from "src/internal/createTerminal";
import { runCli } from "src/runCli";

const code = await runCli(process.argv.slice(2), createTerminal(process.cwd()));

// An app that nobody closes keeps its timers, and they would keep the process.
process.stdout.write("", () => {
  process.exit(code);
});
