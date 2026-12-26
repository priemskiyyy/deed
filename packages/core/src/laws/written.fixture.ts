import fc from "fast-check";
import type { Json } from "src/types/agents/Json";
import type { JsonSchema } from "src/types/agents/JsonSchema";

const NAMES = ["a", "b", "x1", "kind"];

/** Also what no library writes that way today, such as a length without a `type`. */
const WORDS = fc.constantFrom<JsonSchema>(
  { type: "string" },
  { type: "string", minLength: 2 },
  { type: "string", maxLength: 1 },
  { type: "string", pattern: "^x" },
  { type: "number" },
  { type: "integer", minimum: 1 },
  { type: "number", exclusiveMaximum: 2 },
  { type: "number", multipleOf: 2 },
  { type: "boolean" },
  { type: "null" },
  { type: ["string", "null"] },
  { const: "a" },
  { const: 1 },
  { enum: ["a", 1, null] },
  { not: { type: "string" } },
  { not: {} },
  { minLength: 2 },
  { pattern: "^x" },
  { minimum: 1 },
  { maxProperties: 1 },
  { required: ["a"] },
  {},
  { $ref: "#/$defs/Text" },
  { $ref: "#/$defs/Row" },
);

const RIGHT_NAMES = fc.constantFrom<JsonSchema>(
  { type: "string" },
  { type: "string", minLength: 2 },
  { pattern: "^x" },
  { enum: ["a", "b"] },
  {},
);

/** So many times out of ten. */
const some = (times: number, words: fc.Arbitrary<JsonSchema>) =>
  fc.oneof(
    { weight: 10 - times, arbitrary: fc.constant<JsonSchema>({}) },
    { weight: times, arbitrary: words },
  );

const together = (...all: fc.Arbitrary<JsonSchema>[]) =>
  fc
    .tuple(...all)
    .map((parts): JsonSchema =>
      Object.fromEntries(parts.flatMap((part) => Object.entries(part))),
    );

const say = (keyword: string, value: fc.Arbitrary<unknown>) =>
  value.map((one): JsonSchema => ({ [keyword]: one }));

const { part: PART } = fc.letrec<{ part: JsonSchema; object: JsonSchema }>(
  (tie) => {
    const part = tie("part");
    const more = fc.oneof(fc.constant(false), fc.constant(true), part);
    const several = fc.array(part, { minLength: 1, maxLength: 2 });

    const object = together(
      some(9, fc.constant({ type: "object" })),
      some(
        9,
        say(
          "properties",
          fc.dictionary(fc.constantFrom(...NAMES), part, { maxKeys: 3 }),
        ),
      ),
      some(5, say("required", fc.subarray(NAMES, { maxLength: 2 }))),
      some(5, say("additionalProperties", more)),
      some(1, say("patternProperties", fc.record({ "^x": part }))),
      some(1, say("propertyNames", RIGHT_NAMES)),
      some(
        1,
        fc.constantFrom<JsonSchema>(
          { minProperties: 2 },
          { maxProperties: 1 },
          { dependentRequired: { a: ["b"] } },
        ),
      ),
    );

    const record = together(
      fc.constant({ type: "object" }),
      some(7, say("propertyNames", RIGHT_NAMES)),
      say("additionalProperties", part),
    );

    const list = together(
      fc.constant({ type: "array" }),
      some(3, say("prefixItems", several)),
      some(8, say("items", more)),
      some(
        3,
        fc.constantFrom<JsonSchema>(
          { minItems: 1 },
          { maxItems: 1 },
          { uniqueItems: true },
        ),
      ),
    );

    return {
      object,
      part: fc.oneof(
        { maxDepth: 3 },
        { weight: 4, arbitrary: WORDS },
        { weight: 6, arbitrary: tie("object") },
        { weight: 2, arbitrary: record },
        { weight: 2, arbitrary: list },
        {
          weight: 4,
          arbitrary: together(
            some(3, tie("object")),
            fc
              .constantFrom("allOf", "anyOf", "oneOf")
              .chain((keyword) => say(keyword, several)),
          ),
        },
      ),
    };
  },
);

const { value: VALUE } = fc.letrec<{ value: Json }>((tie) => ({
  value: fc.oneof(
    { maxDepth: 3 },
    {
      weight: 1,
      arbitrary: fc.constantFrom<Json[]>(
        "a",
        "x1",
        "",
        0,
        1,
        2,
        1.5,
        null,
        true,
      ),
    },
    {
      weight: 3,
      arbitrary: fc.dictionary(fc.constantFrom(...NAMES), tie("value"), {
        maxKeys: 3,
        // JSON makes none without a prototype.
        noNullPrototype: true,
      }),
    },
    { weight: 1, arbitrary: fc.array(tie("value"), { maxLength: 2 }) },
  ),
}));

/** Any JSON Schema with the words that Deed reads, and a few values that it may be about. */
export const WRITTEN = fc.record({
  root: PART.map((part): JsonSchema => ({
    ...part,
    $defs: {
      Text: { type: "string" },
      Row: { type: "object", properties: { a: { type: "string" } } },
    },
  })),
  values: fc.array(VALUE, { minLength: 8, maxLength: 8 }),
});

const FIELD = fc.constantFrom<JsonSchema>(
  { type: "string" },
  { type: "string", minLength: 2 },
  { type: "number" },
  { const: "a" },
);

/** Something with flat fields, that may refuse all others or say what they are. */
const SIDE = together(
  fc.constant({ type: "object" }),
  say(
    "properties",
    fc.dictionary(fc.constantFrom(...NAMES), FIELD, { maxKeys: 2 }),
  ),
  some(
    6,
    say(
      "additionalProperties",
      fc.oneof(fc.constant(false), fc.constant(false), FIELD),
    ),
  ),
  some(3, say("propertyNames", RIGHT_NAMES)),
);

const SIDES = fc.array(SIDE, { minLength: 1, maxLength: 2 });

/** Two shapes, and each may be two things together. */
export const SHAPES = fc.record({
  shapes: fc.array(SIDES, { minLength: 2, maxLength: 2 }),
  value: fc.dictionary(
    fc.constantFrom(...NAMES),
    fc.constantFrom<Json[]>("a", "xyz", 1),
    { minKeys: 1, noNullPrototype: true },
  ),
});
