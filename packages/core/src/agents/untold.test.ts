import { toJsonSchema, toStandardJsonSchema } from "@valibot/to-json-schema";
import { type } from "arktype";
import type { Type } from "arktype";
import { action } from "src/action";
import { hear } from "src/agents/hear.fixture";
import { tools } from "src/agents/tools";
import { Deed } from "src/Deed";
import type { Schema } from "src/types/Schema";
import * as v from "valibot";
import { describe, expect, test } from "vitest";
import { z } from "zod";

const UNKNOWN_SHAPE = {
  said: { status: "done" },
  errors: [expect.stringContaining("Nobody knows which of its shapes it is")],
};

type Write = Schema["~standard"]["jsonSchema"]["output"];

/** Two letters for Zod, and four for Valibot and ArkType. */
const WAVES = String.fromCodePoint(0x1f44b).repeat(2);

const EVEN = z.string().refine((text) => text.length % 2 === 0);

/** One shape that would name the secret, and one that takes whatever comes. */
const inZod = (code: z.ZodType, other: z.ZodType) =>
  z.union([
    z.looseObject({ code, secret: z.string() }),
    z.looseObject({ code: other }),
  ]);

const rewrite = (schema: Schema, write: Write): Schema => ({
  "~standard": {
    ...schema["~standard"],
    jsonSchema: { input: write, output: write },
  },
});

const chooseInValibot = (code: v.GenericSchema, other: v.GenericSchema) =>
  v.union([
    v.looseObject({ code, secret: v.string() }),
    v.looseObject({ code: other }),
  ]);

const inValibot = (code: v.GenericSchema, other: v.GenericSchema) =>
  toStandardJsonSchema(chooseInValibot(code, other));

/** For an app that lets Valibot go on where it cannot write something. */
const inPatientValibot = (code: v.GenericSchema, other: v.GenericSchema) => {
  const either = chooseInValibot(code, other);

  return rewrite(
    toStandardJsonSchema(either),
    ({ target, libraryOptions }) => ({
      ...toJsonSchema(either, {
        target,
        errorMode: "ignore",
        ...libraryOptions,
      }),
    }),
  );
};

/** An app may say itself how a schema is written. */
const writeAsText = (schema: z.ZodType) => {
  schema._zod.toJSONSchema = () => ({ type: "string" });

  return schema;
};

const inArkType = (code: Type<string>) =>
  type({ code, secret: "string" }).or({ code: "string", "note?": "string" });

describe("a shape that the library has refused, and that looks true in JSON Schema", () => {
  // The library is asked, and it says no.
  test.each<[string, Schema, code: unknown]>([
    ["letters, for Zod", inZod(z.string().min(3), z.string()), WAVES],
    [
      "letters, for Valibot",
      inValibot(v.pipe(v.string(), v.maxLength(3)), v.string()),
      WAVES,
    ],
    [
      "letters, for ArkType",
      type({ code: "string < 4", secret: "string" }).or({
        code: "string",
        "note?": "string",
      }),
      WAVES,
    ],
    [
      "a step that is no whole number",
      inValibot(v.pipe(v.number(), v.multipleOf(0.1)), v.number()),
      0.3,
    ],
    ["a function", inZod(EVEN, z.string()), "abc"],
    [
      "a function of ArkType",
      type({
        code: type("string").narrow((text) => text !== "abc"),
        secret: "string",
      }).or({ code: "string", "note?": "string" }),
      "abc",
    ],
    [
      "a certain kind of address",
      inZod(z.url({ hostname: /^b\.c$/ }), z.string()),
      "https://a.b",
    ],
    ["a token", inZod(z.jwt(), z.string()), "abc"],
    [
      "a number of a card, with one digit that is wrong",
      inZod(z.creditCard(), z.string()),
      "4242424242424241",
    ],
    [
      "a number of an account, with a sum that is wrong",
      inZod(z.iban(), z.string()),
      "DE90370400440532013000",
    ],
    [
      "bytes that are not whole, where an expression stands beside them",
      inZod(z.base64().regex(/^Q/), z.string()),
      "QUI",
    ],
    [
      "bytes for an address that are not whole, where an expression stands beside them",
      inZod(z.base64url().regex(/^Q/), z.string()),
      "QUJDR",
    ],
    [
      "a format of the app, with the name of one that Zod knows",
      inZod(
        z.stringFormat("url", (text) => text.endsWith("/")),
        z.string(),
      ),
      "https://a.b",
    ],
    [
      "one of some texts, and checked after that",
      inZod(z.enum(["abc", "x"]).check(z.startsWith("x")), z.string()),
      "abc",
    ],
    [
      "the names of a record that are numbers",
      inZod(
        z.record(z.number().min(5), z.string()),
        z.record(z.string(), z.string()),
      ),
      { 3: "a" },
    ],
    [
      "two schemas in a pipe of Valibot",
      inValibot(v.pipe(v.string(), v.startsWith("x"), v.string()), v.string()),
      "abc",
    ],
    [
      "a pipe of Valibot in an optional one, in a list",
      inValibot(
        v.array(v.nullable(v.pipe(v.string(), v.minLength(9), v.string()))),
        v.array(v.string()),
      ),
      ["abc"],
    ],
    [
      "a pipe of Valibot in a lazy one",
      inValibot(
        v.lazy(() => v.pipe(v.string(), v.minLength(9), v.string())),
        v.string(),
      ),
      "abc",
    ],
    [
      "a text that the app writes itself, for Zod",
      inZod(writeAsText(z.enum(["a", "b"])), z.string()),
      "abc",
    ],
    [
      "a text that comes before another one, for Valibot",
      inPatientValibot(v.pipe(v.string(), v.minValue("b")), v.string()),
      "abc",
    ],
    [
      "the names of a record that are two texts, for Valibot",
      inValibot(
        v.record(v.pipe(v.string(), v.minLength(9), v.string()), v.string()),
        v.record(v.string(), v.string()),
      ),
      { abc: "a" },
    ],
    [
      "what comes last in a list, for Valibot",
      inValibot(
        v.tupleWithRest([], v.pipe(v.string(), v.minLength(9), v.string())),
        v.array(v.string()),
      ),
      ["abc"],
    ],
    [
      "a list for Valibot that has to include something",
      inValibot(
        v.pipe(v.array(v.string()), v.includes("x")),
        v.array(v.string()),
      ),
      ["abc"],
    ],
    [
      "a date of ArkType, with an expression beside it",
      inArkType(type("string.date").and(/^a/i)),
      "abc",
    ],
    [
      "a text of ArkType that is two things together",
      inArkType(type("string.json").and("string.url")),
      "https://a.b",
    ],
  ])("%s", async (_, schema, code) => {
    expect(await hear(schema, { code, secret: "SECRET" })).toEqual({
      said: { status: "done", result: { code } },
      errors: [],
    });
  });

  // It takes what goes in and not what comes out, so its no says nothing about a result.
  test.each<[string, Schema, code: unknown]>([
    [
      "one of some variants of Valibot, that is two objects",
      inValibot(
        v.variant("kind", [
          v.pipe(
            v.object({
              kind: v.literal("a"),
              title: v.pipe(v.string(), v.startsWith("M")),
            }),
            v.object({ kind: v.literal("a"), title: v.string() }),
          ),
        ]),
        v.object({ kind: v.string(), title: v.string() }),
      ),
      { kind: "a", title: "Bread" },
    ],
    [
      "a text that was checked, and then handed on",
      inZod(z.string().min(9).pipe(z.string()), z.string()),
      "abc",
    ],
    [
      "a text that was made of another one",
      inZod(
        z.codec(z.string().min(9), z.string(), {
          decode: (text) => text,
          encode: (text) => text,
        }),
        z.string(),
      ),
      "abc",
    ],
    [
      "a text with a default, and checked after that",
      inZod(z.string().default("x").check(z.minLength(9)), z.string()),
      "abc",
    ],
    [
      "a number that ArkType makes of a text",
      type({ code: "string.numeric.parse", secret: "string" }).or({
        code: "number",
        "note?": "string",
      }),
      5,
    ],
    [
      "one of two, and both are true",
      inZod(
        z.xor([
          z.looseObject({ note: z.string() }),
          z.looseObject({ user: z.string() }),
        ]),
        z.looseObject({ note: z.string() }),
      ),
      { note: "1", user: "2" },
    ],
  ])("%s, and nobody can tell", async (_, schema, code) => {
    expect(await hear(schema, { code, secret: "SECRET" })).toEqual(
      UNKNOWN_SHAPE,
    );
  });

  test.each<[string, Schema, code: unknown]>([
    ["an address, for Zod", inZod(z.url(), z.string()), "abc"],
    [
      "an address, for Valibot",
      inValibot(v.pipe(v.string(), v.url()), v.string()),
      "abc",
    ],
    [
      "an address, for ArkType",
      type({ code: "string.url", secret: "string" }).or({
        code: "string",
        "note?": "string",
      }),
      "abc",
    ],
    [
      "an email, for Valibot",
      inValibot(v.pipe(v.string(), v.email()), v.string()),
      "abc",
    ],
    [
      "an expression with a flag",
      inZod(z.string().regex(/^x$/m), z.string()),
      "abc",
    ],
    [
      "an expression with a flag, for Valibot",
      inPatientValibot(v.pipe(v.string(), v.regex(/^x$/m)), v.string()),
      "abc",
    ],
    ["an email, for Zod", inZod(z.email(), z.string()), "abc"],
    ["a name of a host", inZod(z.hostname(), z.string()), "a..b"],
    [
      "an address that starts in another way",
      inZod(z.url().startsWith("a"), z.string()),
      "abc",
    ],
    [
      "a length that the app says is another one",
      inZod(z.string().min(9).meta({ minLength: 1 }), z.string()),
      "abc",
    ],
    [
      "a template, for whoever counts an emoji as two",
      inZod(z.templateLiteral([z.string().max(2)]), z.string()),
      WAVES,
    ],
    [
      "a format and an expression, for Valibot",
      inValibot(v.pipe(v.string(), v.uuid(), v.regex(/^a/)), v.string()),
      "abc",
    ],
    [
      "an address that ends in another way, for Valibot",
      inValibot(v.pipe(v.string(), v.url(), v.email()), v.string()),
      "a@b.co",
    ],
    [
      "two expressions of ArkType with a flag",
      inArkType(type(/^x/i).and(/a.b/s)),
      "a b",
    ],
    [
      "a number that is not above another one",
      inZod(z.number().gt(5), z.number()),
      5,
    ],
    [
      "a number that is not below another one",
      inZod(z.number().lt(5), z.number()),
      5,
    ],
    [
      "a number in steps of two and of three, for Valibot",
      inValibot(
        v.pipe(v.number(), v.multipleOf(2), v.multipleOf(3)),
        v.number(),
      ),
      9,
    ],
  ])("%s, and everybody can tell", async (_, schema, code) => {
    expect(await hear(schema, { code, secret: "SECRET" })).toEqual({
      said: { status: "done", result: { code } },
      errors: [],
    });
  });
});

describe("a shape that is true, and does not look so in JSON Schema", () => {
  test.each<[string, z.ZodType, code: string]>([
    ["an expression with a flag", z.string().regex(/^[a-f0-9]+$/i), "ABC"],
    [
      "two expressions with a flag",
      z.string().regex(/^a/i).regex(/c$/i),
      "ABC",
    ],
    ["an address", z.url(), "https://a.b"],
  ])("%s", async (_, schema, code) => {
    const either = z.union([
      z.object({ code: schema, title: z.string() }),
      z.looseObject({ code: z.string() }),
    ]);

    const result = { code, title: "Milk" };

    expect(await hear(either, result)).toEqual({
      said: { status: "done", result },
      errors: [],
    });
  });

  test.each<[string, Schema, code: string]>([
    ["an expression of ArkType with a flag", inArkType(type(/^x/i)), "X1"],
    [
      "an expression with a flag, for Valibot",
      inPatientValibot(v.pipe(v.string(), v.regex(/^x/i)), v.string()),
      "X1",
    ],
    [
      "two expressions of ArkType without one",
      inArkType(type("string.alpha").and(/^a/)),
      "abc",
    ],
    [
      "a format and an expression, for Valibot",
      inValibot(v.pipe(v.string(), v.email(), v.regex(/^a/)), v.string()),
      "a@b.co",
    ],
  ])("%s", async (_, either, code) => {
    const result = { code, secret: "for whoever may hear it" };

    expect(await hear(either, result)).toEqual({
      said: { status: "done", result },
      errors: [],
    });
  });

  test("records of ArkType, each with names of another length", async () => {
    const counts = type({ "[string >= 3]": "number" });

    expect(
      await hear(counts.or({ id: "string", "note?": "string" }), {
        id: "1",
        milk: 2,
      }),
    ).toEqual({
      said: { status: "done", result: { id: "1", milk: 2 } },
      errors: [],
    });

    const either = counts
      .and({ "[string >= 5]": "number > 1" })
      .or({ id: "string", "note?": "string" });

    // Both are true, and `x` is a name of nobody.
    const row = { id: "1", milk: 1, bread: 2 };

    expect(await hear(either, { ...row, x: "SECRET" })).toEqual({
      said: { status: "done", result: row },
      errors: [],
    });

    // The second record refuses this bread, so the milk has no name.
    expect(await hear(either, { ...row, bread: 1 })).toEqual({
      said: { status: "done", result: { id: "1" } },
      errors: [],
    });
  });
});

test("two records of Zod do not excuse a name that neither of them takes", async () => {
  const createRecord = (name: string) =>
    z.partialRecord(z.enum([name]), z.string());

  const either = z.union([
    createRecord("secret").and(createRecord("note")),
    z.looseObject({ id: z.string() }),
  ]);

  expect(await hear(either, { id: "1", secret: "SECRET" })).toEqual({
    said: { status: "done", result: { id: "1" } },
    errors: [],
  });
});

test("a record does not name what only somebody beside it has let through", async () => {
  const some = z.record(
    z.string().refine((name) => name !== "secret"),
    z.string(),
  );

  const together = some.and(z.looseObject({ id: z.string() }));

  expect(await hear(together, { id: "1", secret: "SECRET" })).toEqual({
    said: { status: "done", result: { id: "1" } },
    errors: [],
  });

  // Beside a strict one, the record itself refuses such names.
  expect(
    await hear(some.and(z.strictObject({ id: z.string() })), {
      id: "1",
      note: "2",
    }),
  ).toEqual({
    said: { status: "done", result: { id: "1", note: "2" } },
    errors: [],
  });
});

test("an object of Zod takes other fields, although Zod writes that it refuses them", async () => {
  // Both fit, and an `xor` takes only one.
  const one = z.xor([
    z.looseObject({ count: z.number().optional() }),
    z.object({}),
  ]);

  const schema = z.union([
    z.looseObject({ secret: z.string(), one }),
    z.looseObject({}),
  ]);

  const { said } = await hear(schema, {
    secret: "SECRET",
    one: { count: 1, more: 2 },
  });

  expect(JSON.stringify(said)).not.toContain("SECRET");
});

test("a record whose names a function has refused", async () => {
  const some = z.record(
    z.string().refine((name) => name !== "secret"),
    z.string(),
  );

  const row = z.looseObject({ id: z.string() });

  // Also where the row has a check of its own.
  for (const shape of [row, row.refine(({ id }) => id !== "")]) {
    expect(
      await hear(z.union([some, shape]), { id: "1", secret: "SECRET" }),
    ).toEqual({ said: { status: "done", result: { id: "1" } }, errors: [] });
  }
});

test("a record of Valibot refuses what stands beside it names", async () => {
  const names = v.pipe(v.string(), v.startsWith("x_"));

  const either = v.union([
    v.intersect([
      v.record(names, v.string()),
      v.looseObject({ secret: v.string() }),
    ]),
    v.looseObject({ x_1: v.string() }),
  ]);

  expect(
    await hear(toStandardJsonSchema(either), { x_1: "a", secret: "SECRET" }),
  ).toEqual({ said: { status: "done", result: { x_1: "a" } }, errors: [] });
});

test("no agent reads what Deed has noted for itself", () => {
  const input = z.object({
    id: z.string().regex(/^x/i).trim(),
    labels: z.looseRecord(EVEN, z.url()),
  });

  const deed = new Deed({
    actions: {
      notes: {
        find: action({
          describe: "Finds a note",
          kind: "read",
          input,
          run: () => {},
        }),
      },
    },
  });

  const { $schema: _, ...written } = input["~standard"].jsonSchema.input({
    target: "draft-2020-12",
  });

  expect(tools(deed)[0]?.inputSchema).toEqual(written);
  expect(JSON.stringify(written)).not.toContain("deed:");
});

test("what is selected goes by the flags as well", async () => {
  const deed = new Deed({
    actions: {
      notes: {
        find: action({
          describe: "Finds a note",
          kind: "read",
          input: z.object({ id: z.string().regex(/^x/i) }),
          run: () => {},
        }),
      },
    },
  });

  deed.select({ id: "X1" });

  expect(await tools(deed)[0]?.run({})).toHaveProperty("selected", {
    id: "X1",
  });
});

test("a text that may be any of two is no secret, because both would name it", async () => {
  const text = z.union([EVEN, z.string().refine((text) => text.length > 1)]);

  expect(await hear(text, "ab")).toEqual({
    said: { status: "done", result: "ab" },
    errors: [],
  });
});

/** Writes JSON Schema in another way than the library itself would do it. */
test("a word that Valibot does not have, and that the app told it to leave out", async () => {
  const either = v.union([
    v.looseObject({
      code: v.pipe(v.string(), v.excludes("abc")),
      secret: v.string(),
    }),
    v.looseObject({ code: v.string() }),
  ]);

  const schema = rewrite(
    toStandardJsonSchema(either),
    ({ target, libraryOptions }) => ({
      ...toJsonSchema(either, {
        target,
        ignoreActions: ["excludes"],
        ...libraryOptions,
      }),
    }),
  );

  expect(await hear(schema, { code: "abc", secret: "SECRET" })).toEqual({
    said: { status: "done", result: { code: "abc" } },
    errors: [],
  });
});

test("what a function of Valibot does to all of it, once it is checked", async () => {
  const cutCode = v.pipe(
    v.union([
      v.looseObject({
        code: v.pipe(v.string(), v.minLength(9)),
        title: v.string(),
      }),
      v.looseObject({ code: v.string() }),
    ]),
    v.transform((row) => ({ ...row, code: row.code.slice(0, 3) })),
  );

  const schema = rewrite(
    toStandardJsonSchema(cutCode),
    ({ target, libraryOptions }) => ({
      ...toJsonSchema(cutCode, {
        target,
        errorMode: "ignore",
        ...libraryOptions,
      }),
    }),
  );

  // It was long enough for the first shape, and now it is not any more.
  expect(await hear(schema, { code: "abcdefghi", title: "Milk" })).toEqual(
    UNKNOWN_SHAPE,
  );
});

test("what Valibot cannot write, and the app has written itself", async () => {
  const note = v.object({ note: v.instance(URLSearchParams) });

  const schema = rewrite(
    toStandardJsonSchema(note),
    ({ target, libraryOptions }) => ({
      ...toJsonSchema(note, {
        target,
        overrideSchema: ({ valibotSchema: { type }, jsonSchema }) => {
          if (type !== "instance") {
            return jsonSchema;
          }

          return { type: "object", properties: { size: { type: "number" } } };
        },
        ...libraryOptions,
      }),
    }),
  );

  const found = Object.assign(new URLSearchParams(), { id: "SECRET" });

  expect(await hear(schema, { note: found })).toEqual({
    said: { status: "done", result: { note: {} } },
    errors: [],
  });
});

test("an ArkType that was compiled ahead takes no options, so nothing about it is a proof", async () => {
  const compile = (schema: Schema) =>
    rewrite(schema, (options) => {
      if (options.libraryOptions !== undefined) {
        throw new TypeError("It was compiled ahead.");
      }

      return schema["~standard"].jsonSchema.output(options);
    });

  const checked = inArkType(type("string").narrow((text) => text !== "abc"));

  expect(
    await hear(compile(checked), { code: "abc", secret: "SECRET" }),
  ).toEqual(UNKNOWN_SHAPE);

  const either = type({ kind: "'a'", title: "string" }).or({
    kind: "'b'",
    "note?": "string",
  });

  expect(await hear(compile(either), { kind: "b", title: "SECRET" })).toEqual({
    said: { status: "done", result: { kind: "b" } },
    errors: [],
  });
});

describe("the names of a record", () => {
  test.each<[string, Schema, result: object, heard?: object]>([
    [
      "with a flag",
      z.record(z.string().regex(/^x_/i), z.string()),
      { X_1: "a" },
    ],
    [
      "with a flag, and others are let through",
      z.looseRecord(z.string().regex(/^x_/i), z.string()),
      { X_1: "a", y: "SECRET" },
      { X_1: "a" },
    ],
    [
      "with an expression and a length",
      z.looseRecord(z.string().regex(/^x_/).min(4), z.string()),
      { x_12: "a", x_1: "SECRET" },
      { x_12: "a" },
    ],
    [
      "that were changed after they were checked",
      z.record(z.string().min(3).trim(), z.string()),
      { " ab": "a" },
      { ab: "a" },
    ],
    ["that a function has checked", z.record(EVEN, z.string()), { ab: "a" }],
    [
      "in a list, beside a field that has one",
      z.union([
        z.looseRecord(z.enum(["a"]), z.string()),
        z.looseObject({ b: z.boolean() }),
      ]),
      { a: "x", b: true, c: 1 },
      { a: "x", b: true },
    ],
    [
      "that tell two records apart, and nothing else does",
      z.union([
        z.record(z.string().regex(/^x_/), z.string().trim()),
        z.record(z.string().regex(/^y_/), z.string().trim()),
      ]),
      { x_1: "a" },
    ],
    [
      "with a length, beside a field that has one",
      type({ id: "string", "[string >= 3]": "number" }),
      { id: "1", count: 3, x: "SECRET" },
      { id: "1", count: 3 },
    ],
    [
      "with a length, and what they hold tells the shapes apart",
      type({ counts: { "[string >= 3]": "number" }, owner: "string" }).or({
        counts: { "[string]": "string" },
        "note?": "string",
      }),
      { counts: { milk: "two" }, owner: "SECRET" },
      { counts: { milk: "two" } },
    ],
    [
      "with a length that a shape does not have",
      type({ id: "string", secret: "string", "[string >= 10]": "number" }).or({
        id: "string",
        "note?": "string",
      }),
      { id: "1", secret: "SECRET", description: "a text" },
      { id: "1" },
    ],
  ])("%s", async (_, schema, result, heard = result) => {
    expect(await hear(schema, result)).toEqual({
      said: { status: "done", result: heard },
      errors: [],
    });
  });

  test("that only a function knows, and others are let through", async () => {
    const some = z.looseRecord(EVEN, z.string());

    // The function is asked about each name.
    expect(await hear(some, { ab: "a", abc: "SECRET" })).toEqual({
      said: { status: "done", result: { ab: "a" } },
      errors: [],
    });
    expect(
      await hear(some.and(z.looseObject({ ab: z.string() })), { ab: "a" }),
    ).toEqual({
      said: { status: "done", result: { ab: "a" } },
      errors: [],
    });
  });
});
