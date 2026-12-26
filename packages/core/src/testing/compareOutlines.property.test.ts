import fc from "fast-check";
import { fingerprint } from "src/rules/fingerprint";
import { compareOutlines } from "src/testing/compareOutlines";
import type { JsonSchema } from "src/types/agents/JsonSchema";
import type { Kind } from "src/types/Kind";
import type { Outline } from "src/types/testing/Outline";
import { expect, test } from "vitest";

const TEXT = fc.constantFrom("one", "two");

const SCHEMA: fc.Arbitrary<JsonSchema> = fc
  .uniqueArray(fc.constantFrom("id", "title", "owner"))
  .map((names) => ({
    type: "object",
    properties: Object.fromEntries(
      names.map((name) => [name, { type: "string" }]),
    ),
  }));

const AGENTS = fc.record(
  {
    describe: TEXT,
    isUntrusted: fc.boolean(),
    input: SCHEMA,
    output: SCHEMA,
  },
  { requiredKeys: ["describe", "isUntrusted", "input"] },
);

const OUTLINE: fc.Arbitrary<Outline> = fc.dictionary(
  fc.constantFrom("a.b", "a.c"),
  fc.record(
    {
      title: TEXT,
      keys: TEXT,
      kind: fc.constantFrom<Kind>("read", "change", "final"),
      canUndo: fc.boolean(),
      agents: AGENTS,
    },
    { requiredKeys: ["kind", "canUndo"] },
  ),
);

/** One and the same, and one that differs in little, are more likely than two that share nothing. */
const PAIR = fc.oneof(
  fc.tuple(OUTLINE, OUTLINE),
  OUTLINE.map((one): [Outline, Outline] => [one, structuredClone(one)]),
);

test("it says nothing only where nothing changed", () => {
  const seen = { same: 0, changed: 0 };

  fc.assert(
    fc.property(PAIR, ([before, after]) => {
      const isSame = fingerprint(before) === fingerprint(after);

      seen[isSame ? "same" : "changed"] += 1;
      expect(compareOutlines(before, after).length === 0).toBe(isSame);
    }),
    { numRuns: 2_000, seed: 7 },
  );

  expect(Math.min(seen.same, seen.changed)).toBeGreaterThan(100);
});
