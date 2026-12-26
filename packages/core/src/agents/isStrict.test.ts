import { isStrict } from "src/agents/isStrict";
import { NOTE } from "src/agents/known/NOTE";
import type { JsonSchema } from "src/types/agents/JsonSchema";
import { expect, test } from "vitest";

const text = { type: "string" };

test.each<[string, JsonSchema, boolean]>([
  ["an object", { properties: { a: text } }, false],
  ["others are texts", { additionalProperties: text }, false],
  ["no other field", { additionalProperties: false }, true],
  ["a record", { propertyNames: text, additionalProperties: text }, true],
  ["what only a library knows", { [NOTE.closed]: true }, true],
  ["in a field", { properties: { a: { additionalProperties: false } } }, true],
  ["behind a reference", { $ref: "#/$defs/strict" }, true],
  [
    "in itself",
    { $ref: "#/$defs/tree", properties: { a: { $ref: "#/$defs/tree" } } },
    false,
  ],
])("whether a name can be wrong: %s", (_, part, isPossible) => {
  const root = {
    $defs: {
      strict: { additionalProperties: false },
      tree: { properties: { all: { items: { $ref: "#/$defs/tree" } } } },
    },
  };

  expect(isStrict(part, root)).toBe(isPossible);
});
