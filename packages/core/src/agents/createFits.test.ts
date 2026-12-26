import { createFits } from "src/agents/createFits";
import { NOTE } from "src/agents/known/NOTE";
import { SILENT } from "src/agents/known/SILENT";
import { readJson } from "src/agents/readJson";
import type { Json } from "src/types/agents/Json";
import type { JsonSchema } from "src/types/agents/JsonSchema";
import { expect, test } from "vitest";

type Look = Exclude<keyof ReturnType<typeof createFits>, "names">;

/** Looks at a value that JSON has not changed. */
const createLook =
  (look: Look, root: JsonSchema = {}) =>
  (json: Json, schema: unknown, beside?: unknown[]) =>
    createFits({ root })[look].fits({ json, was: json }, schema, beside);

const fits = createLook("surely");
const fitsPerhaps = createLook("perhaps");
const fitsLoosely = createLook("loosely");

test("types", () => {
  expect(fits(null, { type: ["string", "null"] })).toBe(true);
  expect(fits(null, { type: "object" })).toBe(false);
  expect(fits(true, { type: "boolean" })).toBe(true);
  expect(fits([1], { type: "array", items: { type: "integer" } })).toBe(true);
  expect(fits([1.5], { type: "array", items: { type: "integer" } })).toBe(
    false,
  );
  expect(fits(1.5, { type: "number" })).toBe(true);
  expect(fits("1", { type: "number" })).toBe(false);
});

test("one certain value, or one of some", () => {
  expect(fits({ a: 1 }, { const: { a: 1 } })).toBe(true);
  expect(fits({ a: 1 }, { const: { a: 2 } })).toBe(false);
  expect(fits("a", { enum: ["a", "b"] })).toBe(true);
  expect(fits("c", { enum: ["a", "b"] })).toBe(false);
});

test("shapes in shapes", () => {
  const text = { type: "string" };
  const number = { type: "number" };

  expect(fits("a", { anyOf: [text, number] })).toBe(true);
  expect(fits("a", { oneOf: [number] })).toBe(false);
  expect(fits("a", { allOf: [text, number] })).toBe(false);
  expect(fits("a", { allOf: [text, {}] })).toBe(true);
  expect(fits("a", { not: text })).toBe(false);
  // It is right, and nobody reads it.
  expect(fits("a", { not: number })).toBe(false);
  expect(fits("a", true)).toBe(true);
  expect(fits("a", false)).toBe(false);
});

test("fields that have to be there, and what is in them", () => {
  const schema = { properties: { a: { type: "string" } }, required: ["a"] };

  expect(fits({ a: "1", b: 2 }, schema)).toBe(true);
  expect(fits({ b: 2 }, schema)).toBe(false);
  expect(fits({ a: 1 }, schema)).toBe(false);
  expect(fits({}, { required: ["constructor"] })).toBe(false);
});

test("whatever else is in there", () => {
  const strict = {
    properties: { a: { type: "number" } },
    additionalProperties: false,
  };

  const numbers = {
    patternProperties: { "^n": { type: "number" } },
    additionalProperties: { type: "string" },
  };

  expect(fits({ a: 1 }, strict)).toBe(true);
  expect(fits({ a: 1, b: 2 }, strict)).toBe(false);
  expect(fits({ n1: 1, other: "text" }, numbers)).toBe(true);
  expect(fits({ n1: "text" }, numbers)).toBe(false);
  expect(fits({ other: 1 }, numbers)).toBe(false);
});

test("what may be anything is no proof", () => {
  // ArkType and Effect write a date like this, or a date that may be `null`.
  for (const at of [{}, { anyOf: [{}, { type: "null" }] }]) {
    expect(fits({ at: "1" }, { properties: { at } })).toBe(false);
  }

  for (const schema of [
    { properties: { a: {} } },
    { properties: { a: { description: "A note" } } },
    { additionalProperties: true },
    { propertyNames: { type: "string" }, additionalProperties: {} },
  ]) {
    expect(fits({ a: 1 }, schema)).toBe(false);
    expect(fitsLoosely({ a: 1 }, schema)).toBe(true);
    expect(fits({}, schema)).toBe(true);
  }

  expect(fits(["a"], { items: {} })).toBe(false);
  expect(fits(["a"], { type: "array" })).toBe(false);
  expect(fitsLoosely(["a"], { type: "array" })).toBe(true);
  expect(fits([], { type: "array" })).toBe(true);
  // What nobody names goes nowhere, so it does not matter what it is.
  expect(
    fits({ a: 1 }, { properties: { b: {} }, additionalProperties: {} }),
  ).toBe(true);
});

test("a list may be an object of ArkType, unless a field has to be there", () => {
  const some = { type: "object", properties: { a: {} } };

  for (const schema of [{ type: "object" }, some]) {
    expect(fits(["a"], schema)).toBe(false);
    expect(fitsLoosely(["a"], schema)).toBe(true);
  }

  expect(fitsLoosely(["a"], { ...some, required: ["a"] })).toBe(false);
  expect(fitsLoosely(["a"], { ...some, required: ["length"] })).toBe(true);
});

test("numbers", () => {
  // As a fraction it would be a whole one after fifteen digits.
  expect(fits(4503599627370497, { multipleOf: 2 })).toBe(false);

  const some = { minimum: 1, maximum: 3 };
  const between = { exclusiveMinimum: 1, exclusiveMaximum: 3 };

  expect([0, 1, 3, 4].map((value) => fits(value, some))).toEqual([
    false,
    true,
    true,
    false,
  ]);
  expect([1, 2, 3].map((value) => fits(value, between))).toEqual([
    false,
    true,
    false,
  ]);
  expect(fits(9, { multipleOf: 3 })).toBe(true);
  expect(fits(10, { multipleOf: 3 })).toBe(false);

  // Zod takes these, and Valibot does not.
  for (const value of [0.3, 1]) {
    expect(fits(value, { multipleOf: 0.1 })).toBe(false);
    expect(fitsPerhaps(value, { multipleOf: 0.1 })).toBe(true);
  }

  expect(fits(0.2, { multipleOf: 0.1 })).toBe(true);
  expect(fitsPerhaps(0.25, { multipleOf: 0.1 })).toBe(false);
  expect(fitsPerhaps(10, { multipleOf: 3 })).toBe(false);
  expect(fitsPerhaps(4503599627370497, { multipleOf: 2 })).toBe(false);
});

test("a list that has to be longer than anybody says is no proof", () => {
  expect(fits(["a"], { type: "array", minItems: 1 })).toBe(false);
  expect(
    fits(["a", "b"], {
      type: "array",
      prefixItems: [{ const: "a" }],
      minItems: 2,
    }),
  ).toBe(false);
  expect(
    fits(["a"], { type: "array", prefixItems: [{ const: "a" }], minItems: 1 }),
  ).toBe(true);
});

test("texts", () => {
  expect(fits("ab", { minLength: 3 })).toBe(false);
  expect(fits("abcd", { maxLength: 3 })).toBe(false);
  expect(fits("abc", { minLength: 3, maxLength: 3 })).toBe(true);

  const wave = String.fromCodePoint(0x1f44b);

  // One letter for Zod, and two for Valibot and ArkType.
  for (const part of [{ minLength: 2 }, { maxLength: 1 }]) {
    expect(fits(wave, part)).toBe(false);
    expect(fitsPerhaps(wave, part)).toBe(true);
  }

  expect(fits(wave, { minLength: 1, maxLength: 2 })).toBe(true);
  expect(fitsPerhaps(wave, { minLength: 3 })).toBe(false);
  expect(fitsPerhaps(wave, { maxLength: 0 })).toBe(false);

  expect(fits("note", { pattern: "^[a-z]+$" })).toBe(true);
  expect(fits("NOTE", { pattern: "^[a-z]+$" })).toBe(false);
  expect(fits("1", { pattern: "^[a-z]+$" })).toBe(false);
  expect(fits("a_b", { pattern: "^a\\_b$" })).toBe(true);
  expect(fits("A", { pattern: "^[\\p{L}--[a-z]]$" })).toBe(true);
  expect(fits("a", { pattern: "^[\\p{L}--[a-z]]$" })).toBe(false);
  expect(fits("(", { pattern: "(" })).toBe(false);
});

test("a format says what a text is, and mostly not how somebody finds out", () => {
  const email = { format: "email", pattern: "@" };
  const date = { format: "date-time" };

  // For ArkType it may be a JSON as well, or a date.
  expect(fits("https://a.b", { format: "uri" })).toBe(false);
  expect(fitsPerhaps("https://a.b", { format: "uri" })).toBe(true);
  expect(fitsPerhaps("SECRET", { format: "uri" })).toBe(false);

  for (const part of [
    { format: "email" },
    date,
    { ...date, pattern: "^2" },
    { contentEncoding: "base64" },
    { contentMediaType: "application/json", pattern: "^2" },
  ]) {
    expect(fits("2", part)).toBe(false);
    expect(fitsPerhaps("2", part)).toBe(true);
  }

  expect(fits("a@b", email)).toBe(true);
  expect(fits("a", email)).toBe(false);
  expect(fits("AAAA", { contentEncoding: "base64", pattern: "^A+$" })).toBe(
    true,
  );
});

test("of a `oneOf` only one may be true", () => {
  const [short, long] = [{ maxLength: 5 }, { minLength: 3 }];

  expect(fits("ab", { oneOf: [short, long] })).toBe(true);
  expect(fits("abcd", { oneOf: [short, long] })).toBe(false);
  expect(fits("abcd", { anyOf: [short, long] })).toBe(true);
});

test("a loose record lets through what is not its own", () => {
  const record = {
    type: "object",
    propertyNames: { minLength: 2 },
    additionalProperties: { type: "number" },
  };

  const loose = { ...record, [NOTE.loose]: true };
  const wave = String.fromCodePoint(0x1f44b);

  expect(fits({ ab: 1 }, record)).toBe(true);
  expect(fits({ ab: 1, c: "x" }, record)).toBe(false);
  expect(fits({ ab: 1, c: "x" }, loose)).toBe(true);
  expect(fitsPerhaps({ ab: 1, c: "x" }, loose)).toBe(true);
  expect(fits({ ab: "x" }, loose)).toBe(false);
  expect(fitsPerhaps({ ab: "x" }, loose)).toBe(false);
  // The name may be its own, and "x" is no number.
  expect(fits({ [wave]: "x" }, loose)).toBe(false);

  const { perhaps } = createFits({
    root: loose,
    library: { ask: () => "unclear", findChange: () => "none" },
  });

  const found = { json: { ab: "x" }, was: { ab: "x" } };

  // Of a name that its library says nothing about, nobody knows whose it is.
  expect(perhaps.fits(found, loose)).toBe(true);
});

test("loosely, only what JSON cannot have changed is a no", () => {
  expect(fitsLoosely("a", { type: "string", minLength: 3 })).toBe(true);
  expect(fitsLoosely("A", { type: "string", pattern: "^[a-z]+$" })).toBe(true);
  expect(fitsLoosely(5, { type: "number", maximum: 3 })).toBe(true);
  expect(fitsLoosely(5, { type: "string" })).toBe(false);
  expect(fitsLoosely("a", { type: "string", enum: ["b"] })).toBe(false);
  expect(fitsLoosely(["a", null], { items: { type: "string" } })).toBe(false);
  expect(fitsLoosely(null, { type: "string" })).toBe(false);
  expect(fitsLoosely(null, { type: "number" })).toBe(true);
  // A date is an object, and so is a list for ArkType.
  expect(fitsLoosely("1970-01-01", { type: "object" })).toBe(true);
  expect(fitsLoosely(["a"], { type: "object" })).toBe(true);
  expect(fitsLoosely({}, { type: "string" })).toBe(false);
  expect(fitsLoosely(true, { type: "object" })).toBe(false);
});

/** How a value fits as JSON, when it has been something else before. */
const createBoth = (before: unknown) => {
  const found = readJson(before) ?? { json: null, was: before };

  const createSaid = (look: Look) => (schema: unknown) =>
    createFits({ root: {} })[look].fits(found, schema);

  return {
    fitsExactly: createSaid("surely"),
    fitsPerhaps: createSaid("perhaps"),
    fitsLoosely: createSaid("loosely"),
  };
};

test("what JSON has changed is no certain yes, and no certain no", () => {
  const list = createBoth(["a", NaN]);

  const row = createBoth({
    at: new Date(0),
    limit: Infinity,
    note: undefined,
    run: () => 1,
  });

  const both: [typeof list, object][] = [
    [list, { items: { type: "string" } }],
    [list, { items: { type: ["string", "null"] } }],
    [row, { properties: { at: { type: "object" } } }],
    [row, { properties: { limit: { type: "null" } } }],
    [row, { properties: { limit: { type: "boolean" } } }],
    [row, { properties: { note: { type: "string" } } }],
    [row, { properties: { run: { type: "string" } }, required: ["run"] }],
    [row, { additionalProperties: { type: ["string", "null"] } }],
  ];

  for (const [{ fitsExactly, fitsLoosely }, schema] of both) {
    expect(fitsExactly(schema)).toBe(false);
    expect(fitsLoosely(schema)).toBe(true);
  }

  // Only a text or an object becomes a text.
  expect(row.fitsLoosely({ properties: { at: { type: "null" } } })).toBe(false);

  // What is missing has to be missing for a reason.
  const text = { type: "string" };
  const required = { properties: { note: text }, required: ["note"] };

  expect(row.fitsLoosely(required)).toBe(true);
  expect(createBoth({ at: "1970-01-01" }).fitsLoosely(required)).toBe(false);

  // The note was there, and `undefined`.
  const others = { patternProperties: { "^(?:at|limit|run)$": {} } };

  expect(row.fitsLoosely(others)).toBe(true);
  expect(row.fitsLoosely({ ...others, additionalProperties: false })).toBe(
    false,
  );
});

test("what somebody else has written may have been anything", () => {
  const { fitsExactly, fitsLoosely } = createBoth({
    amount: 5,
    rows: { size: 1, toJSON: () => [{ id: "1" }] },
    toJSON: () => ({ amount: "5", rows: { toJSON: () => [] } }),
  });

  const amount = { properties: { amount: { type: "number" } } };

  expect(fitsExactly(amount)).toBe(false);
  expect(fitsLoosely(amount)).toBe(true);

  // Nothing of it corresponds, so it may be anything all the way down.
  const list = createBoth({ size: 1, toJSON: () => ["a"] });

  for (const schema of [
    { type: "array", items: { type: "string" } },
    { type: "object", properties: { size: { type: "number" } } },
  ]) {
    expect(list.fitsExactly(schema)).toBe(false);
    expect(list.fitsLoosely(schema)).toBe(true);
  }
});

test("a list that writes itself as a text was a list all the same", () => {
  const { fitsPerhaps, fitsLoosely } = createBoth({
    ids: Object.assign(["1", "2"], { toJSON: () => "1,2" }),
  });

  const ids = { type: "array", items: { type: "string" } };

  expect(fitsPerhaps({ properties: { ids } })).toBe(true);
  expect(fitsLoosely({ properties: { ids } })).toBe(true);
});

test("what is never there, whoever asks", () => {
  const { fitsExactly, fitsPerhaps, fitsLoosely } = createBoth({
    a: "1",
    b: undefined,
    at: new Date(0),
  });

  for (const not of [{}, true]) {
    expect(fitsExactly({ properties: { a: { not } } })).toBe(false);
    expect(fitsLoosely({ properties: { a: { not } } })).toBe(false);
    expect(fitsLoosely({ properties: { at: { not } } })).toBe(false);
    expect(fitsPerhaps({ properties: { at: { not } } })).toBe(false);
    expect(fitsLoosely({ properties: { b: { not } } })).toBe(true);
    expect(fitsLoosely({ properties: { c: { not } } })).toBe(true);
  }
});

test("an object of a class is no record, and has more than JSON shows", () => {
  class Note {
    id = "1";
    #kind = "note";

    get kind() {
      return this.#kind;
    }
  }

  const { fitsExactly, fitsLoosely } = createBoth(new Note());
  const text = { type: "string" };

  const record = {
    type: "object",
    propertyNames: text,
    additionalProperties: text,
  };

  expect(fitsExactly(record)).toBe(false);
  expect(fitsLoosely(record)).toBe(true);
  expect(createBoth({ id: "1" }).fitsExactly(record)).toBe(true);
  expect(createBoth(new Map()).fitsExactly(record)).toBe(false);

  const id = { type: "object", properties: { id: text } };

  expect(fitsExactly(id)).toBe(true);
  expect(
    fitsExactly({ ...id, properties: { kind: text }, required: ["kind"] }),
  ).toBe(false);
  expect(fitsExactly({ ...id, properties: { kind: text } })).toBe(false);
  expect(
    fitsLoosely({ ...id, properties: { kind: text }, required: ["kind"] }),
  ).toBe(true);
});

test("lists, of a certain length and with a certain order", () => {
  const pair = {
    prefixItems: [{ type: "string" }, { type: "number" }],
    items: { type: "boolean" },
    minItems: 2,
    maxItems: 3,
  };

  expect(fits(["a", 5], pair)).toBe(true);
  expect(fits(["a", 5, true], pair)).toBe(true);
  expect(fits(["a", 5, 6], pair)).toBe(false);
  expect(fits([5, "a"], pair)).toBe(false);
  expect(fits(["a"], pair)).toBe(false);
  expect(fits(["a", 5, true, true], pair)).toBe(false);
});

test("a text is what it is, whoever stands beside it", () => {
  const text = { type: "string" };

  expect(fits("a", text, [text])).toBe(true);
  expect(fits("a", { type: "number" }, [text])).toBe(false);
});

test("what is written somewhere else", () => {
  const fitsThere = createLook("surely", {
    $defs: {
      "a/b": { type: "string" },
      "a b": { type: "string" },
      "50%25": { type: "string" },
      "100 %": { type: "string" },
    },
  });

  expect(fitsThere("1", { $ref: "#/$defs/a~1b" })).toBe(true);
  expect(fitsThere(1, { $ref: "#/$defs/a~1b" })).toBe(false);

  // As in an address, and as Zod writes it.
  expect(fitsThere("1", { $ref: "#/$defs/a%20b" })).toBe(true);
  expect(fitsThere("1", { $ref: "#/$defs/50%25" })).toBe(true);
  expect(fitsThere("1", { $ref: "#/$defs/100 %" })).toBe(true);
});

test.each<[string, look: Look, beside: unknown[], most: number]>([
  ["", "surely", [], 100],
  [", also loosely beside somebody else", "loosely", [{}], 200],
])(
  "what is wrong far down is not looked for on every way there%s",
  (_, look, beside, most) => {
    let looks = 0;

    const createShape = () => ({
      get type() {
        looks += 1;

        return "object";
      },
      properties: {
        next: { anyOf: [{ $ref: "#" }, { $ref: "#/$defs/other" }] },
      },
    });

    const nest = (depth: number): Json => {
      if (depth === 0) {
        return false;
      }

      return { next: nest(depth - 1) };
    };

    const fitsThere = createLook(
      look,
      Object.assign(createShape(), { $defs: { other: createShape() } }),
    );

    expect(fitsThere(nest(12), { $ref: "#" }, beside)).toBe(false);
    // There are four thousand ways down.
    expect(looks).toBeLessThan(most);
  },
);

test("a library that does not answer may have filled in what is missing, and proves nothing", () => {
  const schema = {
    type: "object",
    properties: { a: true, b: { type: "string" } },
    required: ["a", "b"],
  };

  const looks = createFits({ root: schema, library: SILENT });
  const found = { json: {}, was: {} };

  expect(looks.surely.fits(found, schema)).toBe(false);
  expect(looks.perhaps.fits(found, schema)).toBe(true);
  expect(fitsPerhaps({}, schema)).toBe(false);
});

test("a list may be an object for somebody whom Deed does not know", () => {
  const row = { type: "object", required: ["length"] };

  expect(fits(["a"], row)).toBe(false);
  expect(fitsPerhaps(["a"], row)).toBe(true);
  expect(fitsPerhaps(["a"], { ...row, required: ["size"] })).toBe(false);
  expect(fitsPerhaps(["a"], { type: "string" })).toBe(false);
});

test("a field that is `undefined` counts for a library, and JSON has left it out", () => {
  const looks = createFits({ root: {} });
  const found = { json: { a: 1 }, was: { a: 1, b: undefined } };
  const record = { type: "object", properties: { a: { type: "number" } } };

  expect(looks.surely.fits(found, record)).toBe(true);

  for (const size of [{ minProperties: 2 }, { maxProperties: 1 }]) {
    const schema = { ...record, ...size };

    expect(looks.surely.fits(found, schema)).toBe(false);
    expect(looks.perhaps.fits(found, schema)).toBe(true);
  }

  expect(looks.perhaps.fits(found, { minProperties: 3 })).toBe(false);
});
