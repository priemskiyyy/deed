import { toJsonSchema, toStandardJsonSchema } from "@valibot/to-json-schema";
import { type } from "arktype";
import { hear } from "src/agents/hear.fixture";
import type { Schema } from "src/types/Schema";
import * as v from "valibot";
import { describe, expect, test } from "vitest";
import { z } from "zod";

const UNKNOWN_SHAPE = {
  said: { status: "done" },
  errors: [expect.stringContaining("Nobody knows which of its shapes it is")],
};

const done = (result: unknown) => ({
  said: { status: "done", result },
  errors: [],
});

const WAVE = String.fromCodePoint(0x1f44b);
const isNever = () => false;

const Row = z.looseObject({ id: z.string() });
const InValibot = v.looseObject({ id: v.string() });

const eitherInValibot = (one: v.GenericSchema, other: v.GenericSchema) =>
  toStandardJsonSchema(v.union([one, other]));

/** One shape that names the secret and checks `at`, and one that takes every row. */
const inZod = (at: z.ZodType) =>
  z.union([z.looseObject({ id: z.string(), at, secret: z.string() }), Row]);

const inValibot = (at: v.GenericSchema) =>
  eitherInValibot(
    v.looseObject({ id: v.string(), at, secret: v.string() }),
    InValibot,
  );

/** It only has to end in another way than Valibot itself does it. */
const convertPatiently = (schema: v.GenericSchema): Schema => {
  const { "~standard": standard } = toStandardJsonSchema(schema);

  const write = () => ({
    ...toJsonSchema(schema, { typeMode: "output", errorMode: "ignore" }),
  });

  return {
    "~standard": { ...standard, jsonSchema: { input: write, output: write } },
  };
};

class Box {
  a = "1";
}

const sum = z
  .looseObject({ from: z.number(), to: z.number() })
  .and(Row)
  .refine(({ from, to }) => from <= to);

// JSON Schema says that the first shape is true. Its library has refused it, and only the first one names the secret.
describe("the library refuses a shape, whatever JSON Schema says", () => {
  test.each<[string, Schema, { [name: string]: unknown }, heard: object]>([
    [
      "two together that a function has checked, and one more",
      z.union([sum.and(z.looseObject({ secret: z.string() })), Row]),
      { id: "1", from: 5, to: 1 },
      { id: "1" },
    ],
    [
      "an expression of ArkType, that counts an emoji as two",
      type({ name: /^.{1,5}$/, secret: "string" }).or({
        name: "string",
        "note?": "string",
      }),
      { name: `Mia ${WAVE}` },
      { name: `Mia ${WAVE}` },
    ],
    [
      "one expression of ArkType, and not the other one",
      type({ name: /^.{2}$/, title: "string" }).or({
        name: /^.$/,
        secret: "string",
      }),
      { name: WAVE, title: "Milk" },
      { name: WAVE, title: "Milk" },
    ],
    [
      "words that the app has written itself, for ArkType",
      type({
        id: type("string")
          .narrow(isNever)
          .configure({ jsonSchema: { type: "string" } }),
        secret: "string",
      }).or({ id: "string", "note?": "string" }),
      { id: "1" },
      { id: "1" },
    ],
    [
      "an address that is shorter once it is read",
      inZod(z.url().min(13)),
      { id: "1", at: "https://a.b\n\n" },
      { id: "1" },
    ],
    [
      "a list with a length of its own, and a check beside it",
      inZod(z.tuple([z.string(), z.string()]).check(z.minLength(1))),
      { id: "1", at: ["a"] },
      { id: "1" },
    ],
    [
      "what else is there, when a function has checked it",
      z.union([
        z
          .object({ id: z.string(), secret: z.string() })
          .catchall(z.unknown().refine((one) => typeof one !== "object")),
        Row,
      ]),
      { id: "1", more: { a: 1 } },
      { id: "1" },
    ],
    [
      "what else is there, when it was a number before",
      eitherInValibot(
        v.objectWithRest(
          { id: v.string(), secret: v.string() },
          v.pipe(v.number(), v.any()),
        ),
        InValibot,
      ),
      { id: "1", more: "text" },
      { id: "1" },
    ],
    [
      "more fields than it may have, and JSON leaves one out",
      eitherInValibot(
        v.pipe(
          v.looseObject({ id: v.string(), secret: v.string() }),
          v.maxEntries(2),
        ),
        InValibot,
      ),
      { id: "1", note: undefined },
      { id: "1" },
    ],
    [
      "two lists together that make another one",
      inValibot(v.intersect([v.tuple([v.number()]), v.array(v.number())])),
      { id: "1", at: [1, 2] },
      { id: "1" },
    ],
    [
      "an object of a class, that Valibot does not join",
      inValibot(v.intersect([v.looseObject({ a: v.string() }), v.unknown()])),
      { id: "1", at: new Box() },
      { id: "1" },
    ],
    [
      "a name that is no text",
      inZod(z.record(z.string(), z.string())),
      { id: "1", at: { a: "1", [Symbol("b")]: 1 } },
      { id: "1" },
    ],
    [
      "a field that comes from somebody else",
      inZod(z.strictObject({ a: z.string() })),
      { id: "1", at: Object.assign(Object.create({ b: 1 }), { a: "1" }) },
      { id: "1" },
    ],
    [
      "a least that JSON has no number for",
      inZod(z.number().min(Infinity)),
      { id: "1", at: 5 },
      { id: "1" },
    ],
    [
      "a least that is a big number",
      inZod(z.number().check(z.gte(9n))),
      { id: "1", at: 5 },
      { id: "1" },
    ],
    [
      "a step in a number that is too big for one",
      inZod(z.number().multipleOf(0.5)),
      { id: "1", at: 1e308 },
      { id: "1" },
    ],
  ])("%s", async (_, output, result, heard) => {
    expect(await hear(output, { ...result, secret: "SECRET" })).toEqual(
      done(heard),
    );
  });

  // Where nobody can ask about a part, or where the other shape names nothing in it, the app hears why.
  test.each<[string, Schema, { [name: string]: unknown }]>([
    [
      "names of ArkType that count an emoji as two",
      type({ code: { "[/^.{2}$/]": "number" }, secret: "string" }).or({
        code: "object",
        "note?": "string",
      }),
      { code: { [WAVE]: "x" } },
    ],
    [
      "any other field is a date, for ArkType",
      type({ code: { "c?": "null", "[string]": "Date" }, secret: "string" }).or(
        { code: "object", "note?": "string" },
      ),
      { code: { x: 5 } },
    ],
    [
      "one of two, and only one of them has a default",
      z.union([
        z.looseObject({
          id: z.string(),
          who: z.xor([
            z.object({ email: z.string() }),
            z.object({ email: z.string(), phone: z.string().default("") }),
          ]),
          secret: z.string(),
        }),
        Row,
      ]),
      { id: "1", who: { email: "a@b.co" } },
    ],
    [
      "two together that whoever is around them may change",
      inZod(
        z
          .object({ a: z.string() })
          .and(z.object({ b: z.string() }))
          .superRefine((_, context) => context.addIssue("no"))
          .and(z.object({ c: z.string() })),
      ),
      { id: "1", at: { a: "1", b: "1", c: "1" } },
    ],
    [
      "a function of Valibot that the app has left out",
      convertPatiently(
        v.union([
          v.looseObject({
            id: v.pipe(v.string(), v.check(isNever)),
            secret: v.string(),
          }),
          InValibot,
        ]),
      ),
      { id: "1" },
    ],
  ])("%s, and the app hears why", async (_, output, result) => {
    const { said, errors } = await hear(output, {
      ...result,
      secret: "SECRET",
    });

    expect(said).toEqual({ status: "done" });
    expect(errors).toHaveLength(1);
  });
});

// What comes out of a library may not go in again. That is no reason to say that it is another shape.
describe("the library has changed something in a shape, and it is still that one", () => {
  const Labels = z
    .object({ lang: z.string().default("en") })
    .and(z.record(z.string(), z.number()));

  const LabelsInValibot = v.intersect([
    v.object({ lang: v.optional(v.string(), "en") }),
    v.strictObject({ count: v.number() }),
  ]);

  test.each<[string, Schema, { [name: string]: unknown }, heard: object]>([
    [
      "a default that somebody beside it refuses, for Valibot",
      eitherInValibot(
        v.looseObject({ id: v.string(), labels: LabelsInValibot }),
        v.looseObject({
          id: v.pipe(v.string(), v.minLength(9)),
          secret: v.string(),
        }),
      ),
      { id: "1", labels: { count: 1 } },
      { id: "1", labels: { count: 1, lang: "en" } },
    ],
    [
      "a text that is now anything",
      z.union([
        z.looseObject({
          id: z.string(),
          note: z.string().optional().pipe(z.any()),
        }),
        z.looseObject({ id: z.string().min(9), secret: z.string() }),
      ]),
      { id: "1" },
      { id: "1" },
    ],
  ])("%s", async (_, output, result, heard) => {
    expect(await hear(output, { ...result, secret: "SECRET" })).toEqual(
      done(heard),
    );
  });

  test("a default that a record beside it refuses, so nobody knows", async () => {
    const other = z.looseObject({ id: z.string().min(9), secret: z.string() });
    const either = z.looseObject({ id: z.string(), labels: Labels }).or(other);

    const { said, errors } = await hear(either, {
      id: "1",
      labels: { count: 1 },
      secret: "SECRET",
    });

    expect(said).toEqual({ status: "done" });
    expect(errors).toHaveLength(1);
  });

  // The first one that is true does not name the title, and the other one is true as well.
  test.each<[string, Schema, { [name: string]: unknown }]>([
    [
      "a list with a default",
      Row.or(
        z.looseObject({
          id: z.string(),
          title: z.string(),
          tags: z.array(z.string()).default([]),
        }),
      ),
      { id: "1" },
    ],
    [
      "a number of a text",
      Row.or(
        z.looseObject({
          id: z.string(),
          title: z.string(),
          count: z.coerce.number(),
        }),
      ),
      { id: "1", count: "5" },
    ],
    [
      "a number for one that is wrong",
      Row.or(
        z.looseObject({
          id: z.string(),
          title: z.string(),
          count: z.number().catch(0),
        }),
      ),
      { id: "1", count: "x" },
    ],
    [
      "a number for one that is missing, for Valibot",
      eitherInValibot(
        InValibot,
        v.looseObject({
          id: v.string(),
          title: v.string(),
          count: v.fallback(v.number(), 0),
        }),
      ),
      { id: "1" },
    ],
    [
      "the end of a list, for Valibot",
      eitherInValibot(
        InValibot,
        v.looseObject({
          id: v.string(),
          title: v.string(),
          at: v.tuple([v.number(), v.optional(v.number())]),
        }),
      ),
      { id: "1", at: [1] },
    ],
    [
      "a default that a record beside it refuses",
      z
        .looseObject({ id: z.string(), title: z.string(), labels: Labels })
        .or(Row),
      { id: "1", labels: { count: 1 } },
    ],
  ])("%s does not lose a title without a word", async (_, output, result) => {
    expect(await hear(output, { ...result, title: "Milk" })).toEqual(
      UNKNOWN_SHAPE,
    );
  });

  test.each<
    [string, Schema, { [name: string]: unknown }, heard?: { at: unknown }]
  >([
    [
      "names that may be missing",
      Row.or(
        z.looseObject({
          id: z.string(),
          title: z.string(),
          on: z.record(z.enum(["a", "b"]), z.boolean().optional()),
        }),
      ),
      { id: "1", on: { a: true } },
    ],
    [
      "an emoji, for ArkType",
      type({ name: /^.{2}$/, title: "string" }).or({
        name: "string",
        "note?": "string",
      }),
      { name: WAVE },
    ],
    [
      "a check that only says something about it",
      z
        .looseObject({
          id: z.string().check(z.describe("a name")),
          title: z.string(),
        })
        .or(Row),
      { id: "1" },
    ],
    [
      // It puts `undefined` there, and JSON makes `null` of that in a list.
      "the end of a list, where the first shape has it",
      eitherInValibot(
        v.looseObject({
          id: v.string(),
          title: v.string(),
          at: v.tuple([v.number(), v.optional(v.number())]),
        }),
        InValibot,
      ),
      { id: "1", at: [1] },
      { at: [1, null] },
    ],
  ])("%s, and everybody can tell", async (_, output, result, heard) => {
    expect(await hear(output, { ...result, title: "Milk" })).toEqual(
      done({ ...result, ...heard, title: "Milk" }),
    );
  });
});

describe("an app has put something of its own around a schema", () => {
  const hide = (
    schema: Schema,
    write: () => { [keyword: string]: unknown },
  ) => ({
    "~standard": {
      ...schema["~standard"],
      jsonSchema: { input: write, output: write },
    },
  });

  const Notes = z.union([
    z.looseObject({ kind: z.literal("a"), title: z.string() }),
    z.looseObject({ kind: z.literal("b") }),
  ]);

  const NotesInValibot = eitherInValibot(
    v.looseObject({ kind: v.literal("a"), title: v.string() }),
    v.looseObject({ kind: v.literal("b") }),
  );

  const NotesInArkType = type({ kind: "'a'", title: "string" }).or({
    kind: "'b'",
    "note?": "string",
  });

  const SchemaVague = z.union([
    z.looseObject({ kind: z.string().refine(isNever), title: z.string() }),
    z.looseObject({ kind: z.string() }),
  ]);

  // It asks for JSON Schema without a word about how, so nobody gets to know the library.
  const ask = (schema: Schema) =>
    hide(schema, () =>
      schema["~standard"].jsonSchema.output({ target: "draft-2020-12" }),
    );

  test.each<[string, Schema]>([
    ["Zod", ask(Notes)],
    ["Valibot", ask(NotesInValibot)],
    ["ArkType", ask(NotesInArkType)],
  ])("a kind tells the shapes apart all the same: %s", async (_, output) => {
    expect(await hear(output, { kind: "b", title: "SECRET" })).toEqual(
      done({ kind: "b" }),
    );
    expect(await hear(output, { kind: "a", title: "Milk" })).toEqual(
      done({ kind: "a", title: "Milk" }),
    );
  });

  test("and nothing else is a proof", async () => {
    expect(
      await hear(ask(SchemaVague), { kind: "b", title: "SECRET" }),
    ).toEqual(UNKNOWN_SHAPE);
  });
});

describe("what a library does with a value before it checks it", () => {
  test("a union beside another object, and each has its own fields", async () => {
    const kinds = z.union([
      z.strictObject({ kind: z.literal("a"), title: z.string() }),
      z.strictObject({ kind: z.literal("b"), code: z.string() }),
    ]);

    // Alone, both of them would refuse the `id`.
    const row = { id: "1", kind: "a", title: "Milk" };

    for (const Id of [
      z.object({ id: z.string() }),
      z.strictObject({ id: z.string() }),
    ]) {
      expect(await hear(kinds.and(Id), row)).toEqual(done(row));
    }
  });

  test("a schema that is in itself", async () => {
    const Branch = z.object({
      id: z.string(),
      get all() {
        return z.array(z.union([Branch, z.looseObject({ note: z.string() })]));
      },
    });

    const leaf = { id: "2", all: [] };

    expect(
      await hear(z.looseObject({ tree: Branch }), {
        tree: { id: "1", all: [leaf, { note: "3", owner: "SECRET" }] },
      }),
    ).toEqual(done({ tree: { id: "1", all: [leaf, { note: "3" }] } }));
  });

  test("a list that writes itself as an object", async () => {
    const list = Object.assign(["a"], {
      toJSON: () => ({ size: 1, owner: "SECRET" }),
    });

    // For ArkType a list is an object too.
    expect(await hear(type({ "size?": "number" }), list)).toEqual(
      done({ size: 1 }),
    );
  });

  test("a text of two ways to cut it, and both would name it", async () => {
    const long = z.string().min(4);
    const text = z.union([long.trim(), long.toLowerCase().trim()]);

    expect(await hear(z.object({ text }), { text: "abc  " })).toEqual(
      done({ text: "abc" }),
    );
  });

  test("a function that is asked first", async () => {
    const either = z.union([
      z.looseObject({
        id: z.preprocess((one) => JSON.stringify(one), z.string()),
        title: z.string(),
      }),
      z.looseObject({ id: z.number() }),
    ]);

    expect(await hear(either, { id: 1, title: "Milk" })).toEqual(
      done({ id: "1", title: "Milk" }),
    );
  });

  test("a schema that Valibot chooses once it has seen the value", async () => {
    const chosen = v.lazy((one) => {
      if (one === "x") {
        return v.string();
      }

      return v.pipe(v.string(), v.minLength(9));
    });

    const either = eitherInValibot(
      v.looseObject({ code: chosen, secret: v.string() }),
      v.looseObject({ code: v.string() }),
    );

    expect(await hear(either, { code: "x", secret: "a field" })).toEqual(
      done({ code: "x", secret: "a field" }),
    );
    expect(await hear(either, { code: "abc", secret: "SECRET" })).toEqual(
      UNKNOWN_SHAPE,
    );
  });
});

describe("two shapes in a schema that is written as if it were them", () => {
  const either = v.union([
    v.looseObject({
      code: v.pipe(v.string(), v.minLength(9)),
      secret: v.string(),
    }),
    v.looseObject({ code: v.string() }),
  ]);

  const row = { code: "abc", secret: "SECRET" };

  test.each<[string, v.GenericSchema]>([
    ["optional", v.optional(either)],
    ["exactOptional", v.exactOptional(either)],
    ["undefinedable", v.undefinedable(either)],
    ["nullable", v.nullable(either)],
    ["nullish", v.nullish(either)],
    ["optional and nullable", v.optional(v.nullable(either))],
  ])("%s, and the first one is refused", async (_, schema) => {
    expect(await hear(toStandardJsonSchema(schema), row)).toEqual(
      done({ code: "abc" }),
    );

    expect(
      await hear(toStandardJsonSchema(v.object({ row: schema })), { row }),
    ).toEqual(done({ row: { code: "abc" } }));
  });
});

describe("two together, and one of them has shapes", () => {
  const Text = z.string();
  const row = { id: "1", code: "abc", secret: "a field" };

  test("nobody beside a shape is why it is refused", async () => {
    const either = v.union([
      v.looseObject({
        code: v.pipe(v.string(), v.minLength(9)),
        secret: v.string(),
      }),
      v.looseObject({ code: v.string() }),
    ]);

    expect(
      await hear(toStandardJsonSchema(v.intersect([InValibot, either])), {
        ...row,
        secret: "SECRET",
      }),
    ).toEqual(done({ id: "1", code: "abc" }));
  });

  test("a shape may refuse only what a neighbour has put there", async () => {
    const either = z.union([
      z.looseObject({ id: Text, size: z.never().optional(), owner: Text }),
      z.looseObject({ id: Text }),
    ]);

    const filling = z.looseObject({ size: z.number().default(5) });

    expect(await hear(either.and(filling), { id: "1", owner: "Ada" })).toEqual(
      UNKNOWN_SHAPE,
    );
  });

  // Alone, each of them refuses the `id`. Zod forgives it, when nothing else is wrong with the shape, and something is with all others.
  test.each<[string, z.ZodType]>([
    ["a strict object", z.strictObject({ code: Text, secret: Text })],
    ["a record", z.record(z.enum(["code", "secret"]), Text)],
  ])("a name that only a neighbour knows: %s", async (_, shape) => {
    const either = z.union([shape, z.strictObject({ other: Text })]);

    expect(await hear(z.object({ id: Text }).and(either), row)).toEqual(
      done(row),
    );
  });
});

describe("an object of Valibot that leaves out a field after it was checked", () => {
  const Price = v.pipe(
    v.record(v.string(), v.number()),
    v.minEntries(2),
    v.object({ net: v.number() }),
  );

  const price = { net: 1, tax: 2 };

  test.each<[string, Schema, unknown]>([
    [
      "beside a shape that the library has refused",
      eitherInValibot(
        v.looseObject({ id: v.string(), size: v.number(), price: Price }),
        v.looseObject({
          id: v.string(),
          size: v.pipe(v.string(), v.transform(Number), v.number()),
          owner: v.string(),
        }),
      ),
      { id: "1", size: 5, price, owner: "SECRET" },
    ],
    [
      "beside a shape that names less",
      eitherInValibot(
        v.object({ id: v.string(), title: v.string(), price: Price }),
        v.object({ id: v.string(), price: v.object({ net: v.number() }) }),
      ),
      { id: "1", title: "Milk", price },
    ],
    [
      "the shape itself",
      eitherInValibot(
        v.pipe(
          v.looseObject({ id: v.string(), title: v.string() }),
          v.minEntries(3),
          v.object({ id: v.string(), title: v.string() }),
        ),
        v.object({ id: v.string() }),
      ),
      { id: "1", title: "Milk", from: 1 },
    ],
  ])("%s", async (_, schema, value) => {
    expect(await hear(schema, value)).toEqual(UNKNOWN_SHAPE);
  });
});

describe("any other field of ArkType", () => {
  const at = new Date(2026, 11, 25);
  const text = at.toISOString();

  class Person {
    name = "Ada";
  }

  test.each<[string, Schema, value: unknown, heard: unknown]>([
    [
      "is shorter than the one with a name",
      type({ id: "string", "[string]": "string < 9" }),
      { id: "1", more: "2" },
      { id: "1", more: "2" },
    ],
    [
      "is a date, and so is the one with a name",
      type({ "made?": "Date", "[string]": "Date" }),
      { made: at, seen: at },
      { made: text, seen: text },
    ],
    [
      "is a date, when it ends in the right way",
      type({ id: "string", "[/At$/]": "Date" }),
      { id: "1", madeAt: at, owner: "SECRET" },
      { id: "1", madeAt: text },
    ],
    [
      "may be anything, so nobody has named it",
      type({ id: "string", "[string]": "unknown" }),
      { id: "1", owner: "SECRET" },
      { id: "1" },
    ],
  ])("%s", async (_, schema, value, heard) => {
    expect(await hear(schema, value)).toEqual(done(heard));
  });

  test("is an object of a class, and nobody says what is in it", async () => {
    const people = type({ "id?": "string", "[string]": "unknown" }).and({
      "[/^by/]": type.instanceOf(Person),
    });

    expect(await hear(people, { byAda: new Person() })).toEqual({
      said: { status: "done" },
      errors: [expect.stringContaining("Its schema does not say")],
    });
  });
});
