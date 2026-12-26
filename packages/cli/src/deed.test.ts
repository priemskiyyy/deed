import { execFile } from "node:child_process";
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdtempSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import type { VersionNegotiationMode } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { beforeEach, describe, expect, test, vi } from "vitest";

const read: (text: string) => unknown = JSON.parse;

const findFile = (file: string) =>
  fileURLToPath(new URL(`../../../${file}`, import.meta.url));

const NOTES = findFile("examples/notes");

const PROGRAM = [
  "--import",
  findFile("scripts/resolve-sources.mjs"),
  findFile("packages/cli/src/deed.ts"),
];

/** Runs the program itself, as somebody does in the folder of the app. */
const type = (line: string, folder = NOTES) =>
  new Promise<string[]>((resolve) => {
    const child = execFile(
      process.execPath,
      [...PROGRAM, ...line.split(" ")],
      { cwd: folder },
      (_, stdout, stderr) => {
        resolve([
          stdout.trimEnd(),
          stderr.trimEnd(),
          `ends with ${child.exitCode}`,
        ]);
      },
    );
  });

let folder = "";

beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), "deed-cli-"));

  return () => {
    rmSync(folder, { recursive: true, force: true });
  };
});

test("works in the folder of an app, with the `paths` of its tsconfig", async () => {
  const [json = "", , end] = await type("list --json");

  expect(read(json)).toMatchObject({ "notes.archive": { keys: "E" } });
  expect(end).toBe("ends with 0");
  // The lock of the example is that of today.
  expect(await type("lock --check")).toEqual([
    "Nothing changed.",
    "",
    "ends with 0",
  ]);
  expect(await type("attack")).toEqual([
    "Every action is what it says it is.",
    "",
    "ends with 0",
  ]);
});

test("writes the lock beside the config, also from another folder", async () => {
  const app = path.join(folder, "app");

  cpSync(path.join(NOTES, "tsconfig.json"), path.join(app, "tsconfig.json"));
  cpSync(path.join(NOTES, "src"), path.join(app, "src"), { recursive: true });
  cpSync(path.join(NOTES, "deed.config.ts"), path.join(app, "deed.config.ts"));
  // Packages are found from the files that ask for them.
  cpSync(path.join(NOTES, "node_modules"), path.join(app, "node_modules"), {
    recursive: true,
    dereference: true,
  });

  appendFileSync(path.join(app, "deed.config.ts"), "console.log('hello');");

  const [said, logged, end] = await type(
    "lock --config app/deed.config.ts",
    folder,
  );

  expect(said).toContain("Written to deed.lock.json. Commit it.");
  // Whoever reads what was asked for does not read what the app says as well.
  expect(said).not.toContain("hello");
  expect(logged).toBe("hello");
  expect(end).toBe("ends with 0");
  expect(existsSync(path.join(app, "deed.lock.json"))).toBe(true);
  expect(existsSync(path.join(folder, "deed.lock.json"))).toBe(false);
});

test("says what is missing when it cannot run", async () => {
  expect(await type("list", folder)).toEqual([
    "",
    "deed: there is no deed.config.ts in this folder. `deed --help` shows one.",
    "ends with 2",
  ]);
  expect(await type("list --config nothing.ts")).toEqual([
    "",
    "deed: there is no nothing.ts in this folder. `deed --help` shows one.",
    "ends with 2",
  ]);

  const [, wrong, end] = await type("list --config package.json");

  expect(wrong).toContain("deed: package.json cannot be loaded: ");
  expect(end).toBe("ends with 2");
});

describe.each<{ name: string; mode: VersionNegotiationMode }>([
  { name: "a client of today", mode: "legacy" },
  { name: "a client of 2026", mode: { pin: "2026-07-28" } },
])("deed mcp with $name", ({ mode }) => {
  const connect = async (args: string[]) => {
    const asked: string[] = [];
    const lists: number[] = [];
    let logged = "";

    const client = new Client(
      { name: "agent", version: "1.0.0" },
      {
        capabilities: { elicitation: {} },
        versionNegotiation: { mode },
        listChanged: {
          tools: {
            debounceMs: 0,
            onChanged: (_, all) => {
              lists.push(all?.length ?? 0);
            },
          },
        },
      },
    );

    client.setRequestHandler("elicitation/create", ({ params }) => {
      asked.push(params.message);

      return { action: "accept", content: {} };
    });

    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [...PROGRAM, "mcp", ...args],
      cwd: NOTES,
      stderr: "pipe",
    });

    transport.stderr?.on("data", (chunk: unknown) => {
      logged += String(chunk);
    });
    await client.connect(transport);

    return { client, transport, asked, lists, readLog: () => logged };
  };

  test("an agent on this machine tries the app, and a person says yes", async () => {
    const { client, asked, readLog } = await connect([]);
    const { tools } = await client.listTools();

    expect(client.getServerVersion()).toMatchObject({ name: "deed" });
    expect(tools.map(({ name }) => name)).toEqual([
      "notes_list",
      "notes_archive",
      "notes_remove",
    ]);
    expect(
      await client.callTool({
        name: "notes_archive",
        arguments: { note: "1" },
      }),
    ).toMatchObject({ isError: false });
    expect(asked).toEqual(['Archive: {"note":"1"}']);
    // It is one app, and it remembers.
    expect(
      (await client.callTool({ name: "notes_list", arguments: {} }))
        .structuredContent,
    ).toMatchObject({ result: { notes: [{ id: "2" }, { id: "3" }] } });

    await client.close();
    await vi.waitFor(() => {
      expect(readLog()).toContain("notes_archive: done\nnotes_list: done");
    });
  });

  test("with as much trust as you say", async () => {
    const { client } = await connect(["--trust", "read"]);
    const { tools } = await client.listTools();

    expect(tools.map(({ name }) => name)).toEqual(["notes_list"]);

    await client.close();
  });
});
