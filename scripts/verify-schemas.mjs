import { testWithOlder } from "./testWithOlder.mjs";

// What an agent hears depends on what a library writes about a schema, and each version writes a little more. The first of each is one of the oldest that Deed can ask.

const OLDER = [
  ["zod-4.2", "zod"],
  ["zod-4.5", "zod"],
  ["valibot-1.5", "@valibot/to-json-schema"],
  ["arktype-2.1", "arktype"],
];

const versions = OLDER.map(([tool, name]) => {
  const version = testWithOlder(tool, name, [
    "packages/core/src/laws/known.property.test.ts",
    "packages/core/src/laws/pairs.property.test.ts",
    "--testNamePattern",
    `^${tool.split("-")[0]}`,
  ]);

  return `${name} ${version}`;
});

console.log(`What Deed proves is true with ${versions.join(", ")} too.`);
