import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import ts from "typescript";
import { packages, workspace } from "./packages.mjs";

const artifacts = path.join(workspace, ".artifacts");
const consumer = mkdtempSync(path.join(tmpdir(), "deed-consumer-"));

const run = (command, args, cwd = consumer, env = {}) => {
  try {
    return execFileSync(command, args, {
      cwd,
      encoding: "utf8",
      stdio: "pipe",
      env: { ...process.env, ...env },
    });
  } catch (error) {
    throw new Error(
      `${command} ${args.join(" ")} failed:\n${error.stdout}\n${error.stderr}`,
      { cause: error },
    );
  }
};

/** Puts a package that passed next to its checksum, where publish.yml finds it. */
const stage = ({ name }, tarball) => {
  const directory = path.join(artifacts, "release", name);
  const file = path.basename(tarball);
  const hash = createHash("sha256").update(readFileSync(tarball)).digest("hex");

  mkdirSync(directory, { recursive: true });
  copyFileSync(tarball, path.join(directory, file));
  writeFileSync(path.join(directory, "SHA256SUMS"), `${hash}  ${file}\n`);
};

const listEntries = ({ exports }) =>
  Object.values(exports).flatMap(({ types, import: source }) => [
    path.normalize(types),
    path.normalize(source),
  ]);

// Everything else stands on its own.
const DEPENDENCIES = {
  "@priemskiyyy/deed-cli": ["@modelcontextprotocol/server"],
};

const FORBIDDEN = [ts.SyntaxKind.AnyKeyword, ts.SyntaxKind.ReadonlyKeyword];

const verifyDeclaration = (file) => {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
  );

  const visit = (node) => {
    // `-readonly` takes one away.
    if (ts.isMappedTypeNode(node)) {
      assert(
        node.readonlyToken === undefined ||
          node.readonlyToken.kind === ts.SyntaxKind.MinusToken,
        `${file} adds readonly`,
      );
    }

    assert(
      !FORBIDDEN.includes(node.kind),
      `${file} exposes ${ts.SyntaxKind[node.kind]}`,
    );
    ts.forEachChild(node, visit);
  };

  visit(source);
};

try {
  mkdirSync(artifacts, { recursive: true });
  rmSync(path.join(artifacts, "release"), { recursive: true, force: true });

  const tarballs = packages.map(({ directory, manifest }) => {
    const root = path.join(workspace, directory);

    run("pnpm", ["exec", "publint", "--strict", directory], workspace);

    const [packed] = JSON.parse(
      run(
        "npm",
        ["pack", "--ignore-scripts", "--json", "--pack-destination", artifacts],
        root,
      ),
    );

    const files = packed.files.map((file) => file.path);

    for (const required of ["README.md", "LICENSE", ...listEntries(manifest)]) {
      assert(files.includes(required), `${manifest.name} ships no ${required}`);
    }

    assert.deepEqual(
      files.filter((file) =>
        /^src\/|\.(?:test|fixture|contracts)\.|\/contracts\//.test(file),
      ),
      [],
      `${manifest.name} ships files that nobody needs`,
    );

    assert.deepEqual(
      Object.keys({
        ...manifest.dependencies,
        ...manifest.optionalDependencies,
      }),
      DEPENDENCIES[manifest.name] ?? [],
      `${manifest.name} depends on something else than it should`,
    );

    assert(
      manifest.scripts?.["lint:typescript"] !== undefined,
      `${manifest.name} has no lint:typescript, so nobody checks its types`,
    );

    for (const file of readdirSync(path.join(root, "dist"), {
      recursive: true,
    })) {
      const source = path.join(root, "dist", file);

      if (!/\.(?:js|d\.ts)$/.test(file)) {
        continue;
      }

      assert(
        !/from\s+["']src\//.test(readFileSync(source, "utf8")),
        `${file} kept the src alias`,
      );

      if (file.endsWith(".d.ts")) {
        verifyDeclaration(source);
      }
    }

    return path.join(artifacts, packed.filename);
  });

  writeFileSync(
    path.join(consumer, "package.json"),
    JSON.stringify({ name: "consumer", private: true, type: "module" }),
  );

  const hasDependencies = ({ manifest }) => manifest.dependencies !== undefined;

  run("npm", [
    "install",
    "--offline",
    "--legacy-peer-deps",
    "--no-audit",
    "--no-fund",
    ...tarballs.filter((_, index) => !hasDependencies(packages[index])),
  ]);

  // npm would ask the registry for what these need, so they get what is installed here.
  for (const [index, { directory, manifest }] of packages.entries()) {
    if (!hasDependencies({ manifest })) {
      continue;
    }

    const home = path.join(consumer, "node_modules", manifest.name);

    mkdirSync(home, { recursive: true });
    run("tar", ["-xzf", tarballs[index], "-C", home, "--strip-components=1"]);

    for (const name of Object.keys(manifest.dependencies)) {
      const link = path.join(consumer, "node_modules", name);

      mkdirSync(path.dirname(link), { recursive: true });
      symlinkSync(path.join(workspace, directory, "node_modules", name), link);
    }
  }

  // The peers an app has, at the versions this repository tests.
  mkdirSync(path.join(consumer, "node_modules/@types"), { recursive: true });

  for (const peer of ["react", "react-dom", "@types/react"]) {
    symlinkSync(
      path.join(workspace, "node_modules", peer),
      path.join(consumer, "node_modules", peer),
    );
  }

  writeFileSync(
    path.join(consumer, "schema.ts"),
    `// A schema without a library: what the standard asks for, and nothing else.
import type { Schema } from "@priemskiyyy/deed";

export type Note = { note: string };

const isNote = (value: unknown): value is Note =>
  typeof value === "object" &&
  value !== null &&
  "note" in value &&
  typeof value.note === "string";

const tell = (): Record<string, unknown> => ({
  type: "object",
  properties: { note: { type: "string", description: "The id of a note" } },
  required: ["note"],
});

export const note: Schema<Note> = {
  "~standard": {
    version: 1,
    vendor: "app",
    validate: (value) =>
      isNote(value)
        ? { value: { note: value.note } }
        : { issues: [{ message: "A note is needed", path: ["note"] }] },
    jsonSchema: { input: tell, output: tell },
  },
};
`,
  );
  writeFileSync(
    path.join(consumer, "app.tsx"),
    `import { action, Deed } from "@priemskiyyy/deed";
import type { Outcome } from "@priemskiyyy/deed";
import { mcp, tools, webmcp } from "@priemskiyyy/deed/agents";
import { attack, compareOutlines, outline, stress } from "@priemskiyyy/deed/testing";
import { DeedProvider, useAction, useDeed, useOffers, useQuestion, useSelect } from "@priemskiyyy/deed-react";
import { note } from "./schema.ts";

type User = { id: string; isOwner: boolean };

const user: User = { id: "ada", isOwner: true };

export const deed = new Deed({
  who: () => user,
  actions: {
    notes: {
      archive: action({
        title: () => "Archive",
        describe: "Archives one note",
        kind: "change",
        input: note,
        can: (who: User) => who.isOwner || "Only the owner",
        run: ({ note }) => note.length,
        undo: () => {},
      }),
    },
  },
});

declare module "@priemskiyyy/deed-react" {
  interface Register {
    deed: typeof deed;
  }
}

export const Row = ({ note }: { note: string }) => {
  const { archive } = useDeed().do.notes;
  const { title, state, run } = useAction(archive, { note });
  const answer: () => Promise<Outcome<number>> = run;

  useSelect({ note });

  // @ts-expect-error nothing with a nota can be selected, so the app is registered
  useSelect({ nota: note });

  return (
    <button disabled={state !== "ready"} onClick={() => { answer().catch(() => {}); }}>
      {title}
    </button>
  );
};

export const Page = () => (
  <DeedProvider deed={deed}>
    <Row note="1" />
    <Count />
  </DeedProvider>
);

const Count = () => {
  const action: "notes.archive" | undefined = useOffers()[0]?.action;

  return <p>{action}{useQuestion()?.title}</p>;
};

const createApp = () => ({ deed, state: () => null });
const inputs = { "notes.archive": [{ note: "1" }] };

export const checks = {
  attack: () => attack(createApp, { inputs }),
  stress: () => stress(createApp, { inputs, lives: 5 }),
  outline: () => compareOutlines(outline(deed), outline(deed)),
  agents: () => [webmcp(deed), mcp(deed, { trust: "read" }), tools(deed)],
};
`,
  );

  writeFileSync(
    path.join(consumer, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        exactOptionalPropertyTypes: true,
        skipLibCheck: false,
        noEmit: true,
        allowImportingTsExtensions: true,
        jsx: "react-jsx",
        target: "es2022",
        module: "nodenext",
        lib: ["es2022", "dom"],
        types: [],
      },
    }),
  );

  for (const compiler of [
    "node_modules/.bin/tsc",
    "tools/typescript-7/node_modules/.bin/tsc",
  ]) {
    run(path.join(workspace, compiler), ["-p", "."]);
  }

  const listValues = (file) => {
    const program = ts.createProgram({ rootNames: [file], options: {} });
    const checker = program.getTypeChecker();
    const module = checker.getSymbolAtLocation(program.getSourceFile(file));

    return checker.getExportsOfModule(module).flatMap((symbol) => {
      const target =
        symbol.flags & ts.SymbolFlags.Alias
          ? checker.getAliasedSymbol(symbol)
          : symbol;

      return target.flags & ts.SymbolFlags.Value ? [symbol.name] : [];
    });
  };

  const promised = packages.flatMap(({ directory, manifest }) =>
    Object.entries(manifest.exports).map(([entry, { types }]) => [
      path.posix.join(manifest.name, entry),
      listValues(path.join(workspace, directory, types)),
    ]),
  );

  writeFileSync(
    path.join(consumer, "run.mjs"),
    `import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { action, Deed } from "@priemskiyyy/deed";
import { DeedProvider, useAction } from "@priemskiyyy/deed-react";
import { tools } from "@priemskiyyy/deed/agents";
import { attack, stress } from "@priemskiyyy/deed/testing";
import { note } from "./schema.ts";

for (const [entry, promised] of ${JSON.stringify(promised)}) {
  const values = await import(entry);

  assert.deepEqual(promised.filter((name) => values[name] === undefined), [], entry + " has a type without a value");
  assert.deepEqual(Object.keys(values).filter((name) => !promised.includes(name)), [], entry + " has a value without a type");
}

const createApp = () => {
  const notes = new Set(["1", "2"]);

  const deed = new Deed({
    who: () => ({ isOwner: true }),
    confirm: () => true,
    actions: {
      notes: {
        archive: action({
          title: () => "Archive",
          describe: "Archives one note",
          kind: "change",
          input: note,
          when: ({ note }) => notes.has(note) || "It is archived",
          run: ({ note }) => { notes.delete(note); },
          undo: ({ note }) => { notes.add(note); },
        }),
      },
    },
  });

  return { deed, state: () => Array.from(notes).sort() };
};

const inputs = { "notes.archive": [{ note: "1" }, { note: "2" }] };

assert.deepEqual(await attack(createApp, { inputs }), []);

const { broken, untouched } = await stress(createApp, { inputs });

assert.equal(broken, null);
assert.deepEqual(untouched, []);

const { deed } = createApp();
const [archive] = tools(deed);

assert.deepEqual(await archive.run({ note: "1" }), { status: "done" });
assert.deepEqual(await archive.run({ note: "1" }), { status: "unfit", why: "It is archived" });
assert.equal((await deed.undo()).status, "done");

const Row = () => {
  const { title, state } = useAction(deed.do.notes.archive, { note: "1" });

  return createElement("p", null, title, " ", state);
};

assert.equal(
  renderToString(createElement(DeedProvider, { deed }, createElement(Row))),
  "<p>Archive<!-- --> <!-- -->ready</p>",
);
`,
  );
  run(process.execPath, ["run.mjs"]);

  writeFileSync(
    path.join(consumer, "deed.config.ts"),
    `import { action, Deed } from "@priemskiyyy/deed";
import { config } from "@priemskiyyy/deed-cli";
import { note } from "./schema.ts";

export default config({
  create: () => {
    const notes = new Set(["1", "2"]);

    const deed = new Deed({
      actions: {
        notes: {
          archive: action({
            title: () => "Archive",
            describe: "Archives one note",
            kind: "change",
            input: note,
            when: ({ note }) => notes.has(note) || "It is archived",
            run: ({ note }) => { notes.delete(note); },
          }),
        },
      },
    });

    return { deed, state: () => notes };
  },
  inputs: { "notes.archive": [{ note: "1" }, { note: "2" }] },
});
`,
  );

  // What \`npx deed\` starts.
  const program = path.join(
    consumer,
    "node_modules/@priemskiyyy/deed-cli",
    packages.find(({ manifest }) => manifest.bin?.deed !== undefined).manifest
      .bin.deed,
  );

  for (const line of ["list", "lock", "lock --check", "attack", "stress"]) {
    run(process.execPath, [program, ...line.split(" ")]);
  }

  assert.match(run(process.execPath, [program, "list"]), /^notes\.archive/m);

  for (const [index, { manifest }] of packages.entries()) {
    stage(manifest, tarballs[index]);
  }

  console.log(
    `${packages.length} packages: packed, installed, type-checked on TypeScript 6 and 7, and used.`,
  );
} finally {
  rmSync(consumer, { recursive: true, force: true });
}
