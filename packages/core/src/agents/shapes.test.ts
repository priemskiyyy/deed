import {
  type ConversionConfig,
  toJsonSchema,
  toStandardJsonSchema,
} from "@valibot/to-json-schema";
import { scope, type } from "arktype";
import { hear } from "src/agents/hear.fixture";
import { hideVendor } from "src/agents/hideVendor.fixture";
import { putAround } from "src/agents/putAround.fixture";
import type { Schema } from "src/types/Schema";
import * as v from "valibot";
import { describe, expect, test } from "vitest";
import { z } from "zod";

const UNKNOWN_SHAPE = {
  said: { status: "done" },
  errors: [expect.stringContaining("Nobody knows which of its shapes it is")],
};

const Text = z.string();
const Row = z.looseObject({ id: Text });
const Part = z.looseObject({ p: Text });
const Both = z.looseObject({ p: Text, owner: Text });
const BothInArkType = type({ p: "string", owner: "string" });
const both = { a: { p: "1", owner: "SECRET" } };
const isOther = (name: string) => name !== "a";
const Never = z.never().optional();
const Span = z.looseObject({ from: z.number(), to: z.number() });
const Tags = z.array(Text).min(1).meta({ id: "ShapesTags" });

/** It is in itself, so Zod writes it once, and refers to it everywhere else. */
const Step = z.looseObject({
  code: Text.min(4),
  get next(): z.ZodType {
    return Step.optional();
  },
});

const cutStep = (step: z.infer<typeof Step>) => ({
  ...step,
  code: step.code.slice(0, 1),
});

const AnyStep = z.looseObject({ code: Text });

const Tree = z.union([
  z.looseObject({
    title: Text,
    get child(): z.ZodType {
      return Tree.optional();
    },
  }),
  z.looseObject({ name: Text, code: Text.min(4).trim() }),
]);

const RowInValibot = v.looseObject({ id: v.string() });
const trimmed = v.pipe(v.string(), v.minLength(4), v.trim());

const upper = v.pipe(
  v.picklist(["a", "b"]),
  v.transform((kind) => kind.toUpperCase()),
);

const long = v.pipe(v.string(), v.minLength(9));

const Coded = type({ code: "string", "note?": "string" });

const Strict = type({
  title: "string",
  "[/^tag_/]": { name: "string" },
  "+": "reject",
});

const Sized = type({
  title: "string",
  tag_1: { name: "string", secret: "string" },
  "[/^tag_/]": { size: "number" },
});

const tagged = { title: "Milk", tag_1: { name: "a", secret: "SECRET" } };

const date = new Date(2026, 11, 25);

class Page {
  meta: object;

  constructor(meta: object) {
    this.meta = meta;
  }
}

/** ArkType has no words for a class, so the app writes itself what is in it. */
const writePages = (meta: object) =>
  scope(
    {
      Page: type.instanceOf(Page),
      One: { page: "Page" },
      Some: {
        x_1: { "name?": "string" },
        // ArkType writes them in the order of their names, and this one comes first.
        "[/^a_/]": { title: "string" },
        "[/^x_/]": "Page",
      },
    },
    {
      toJsonSchema: {
        fallback: {
          proto: () => ({ type: "object", properties: { meta } }),
          default: ({ base }) => base,
        },
      },
    },
  ).export();

const writePage = (meta: object) => writePages(meta).One;

const Written = { type: "string" };
const WrittenName = { type: "object", properties: { name: Written } };
const at = date.toISOString();

/** Nobody can ask it, as if it had been compiled ahead. */
const compile = (schema: Schema): Schema => ({
  "~standard": schema["~standard"],
});

/** The app writes it itself, and passes on nothing that Deed has asked for. */
const writeItself = (
  schema: Schema,
  json: { [keyword: string]: unknown },
): Schema => ({
  "~standard": {
    ...schema["~standard"],
    jsonSchema: { input: () => json, output: () => json },
  },
});

type Write = Schema["~standard"]["jsonSchema"]["output"];

/** For an app that lets Valibot go on where it cannot write something, such as a `trim`, and that may say more itself. */
const inValibot = (
  schema: v.GenericSchema,
  config: ConversionConfig = {},
): Schema => {
  const write: Write = ({ libraryOptions }) => ({
    ...toJsonSchema(schema, {
      target: "draft-2020-12",
      typeMode: "output",
      errorMode: "ignore",
      ...config,
      ...libraryOptions,
    }),
  });

  return {
    "~standard": {
      ...toStandardJsonSchema(schema)["~standard"],
      jsonSchema: { input: write, output: write },
    },
  };
};

/** It does what JSON Schema says, and nobody knows it. */
const inNobody = (shapes: v.GenericSchema[]) =>
  hideVendor(toStandardJsonSchema(v.union(shapes)));

class Lazy {
  title = "Milk";

  get code() {
    return undefined;
  }
}

// Each of these guards one rule: without it, the secret goes out.
describe("a field that nobody has named stays here", () => {
  test.each<[string, Schema, value: unknown]>([
    [
      "in a loose record that nobody can ask, with a name that it does not write",
      putAround(z.looseRecord(Text.max(1), Text)),
      { a: "x", owner: "SECRET" },
    ],
    [
      "in a refused shape, beside a loose record that nobody can ask",
      putAround(
        z.union([
          z.looseRecord(Text.max(1), z.number()),
          Span.extend({ owner: Text }).refine(({ from, to }) => from <= to),
        ]),
      ),
      { from: 5, to: 1, owner: "SECRET" },
    ],
    [
      "in a refused shape that somebody beside it lets more through, where nobody can ask",
      putAround(
        Row.and(
          z.looseObject({
            at: z.union([
              z.looseObject({ kind: Text, owner: Text.max(3) }),
              z.object({ kind: Text, count: z.number() }),
            ]),
          }),
        ),
      ),
      { id: "1", at: { kind: "a", count: 1, owner: "SECRET" } },
    ],
    [
      "whose name a record does not take, by a flag that nobody has written",
      putAround(
        z.record(Text.regex(/^[^S]/i), Text).and(z.looseObject({ id: Text })),
      ),
      { id: "1", secret: "SECRET" },
    ],
    [
      "whose name a record does not take, by a function that nobody has written",
      putAround(
        z
          .record(
            Text.refine((name) => name !== "secret"),
            Text,
          )
          .and(z.looseObject({ id: Text })),
      ),
      { id: "1", secret: "SECRET" },
    ],
    [
      "in a field that a record does not take and somebody beside it names, by a function that nobody has written",
      putAround(
        z.record(Text.refine(isOther), Both).and(z.object({ a: Part })),
      ),
      both,
    ],
    [
      "in a field that a record does not take and somebody beside it names, by a flag that nobody has written",
      putAround(
        z.record(Text.regex(/^[^A]/i), Both).and(z.strictObject({ a: Part })),
      ),
      both,
    ],
    [
      "in a field that a record of ArkType does not take and somebody beside it names",
      compile(
        type({ a: { p: "string" } })
          .and(type.Record(type("string").narrow(isOther), BothInArkType))
          .onUndeclaredKey("reject"),
      ),
      both,
    ],
    [
      "whose name an expression has not found, by a flag that nobody has written",
      putAround(
        z.looseRecord(Text.regex(/^[^S]/i), Text).and(z.looseObject({})),
      ),
      { id: "1", secret: "SECRET" },
    ],
    [
      "whose name an expression alone has not found, by a flag that nobody has written",
      putAround(z.looseRecord(Text.regex(/^[^S]/i), Text)),
      { id: "1", secret: "SECRET" },
    ],
    [
      "in a refused shape, beside a record that only seems to be wrong about it",
      putAround(
        z.union([
          z.looseRecord(
            Text.refine((name) => name === "id"),
            Text,
          ),
          z
            .looseObject({ size: z.number(), secret: Text })
            .refine(({ size }) => size < 3),
        ]),
      ),
      { id: "1", size: 5, secret: "SECRET" },
    ],
    [
      "in a refused shape beside a record that also describes the rest, where nobody can ask",
      putAround(
        z
          .object({
            at: z.union([
              z.looseObject({ owner: Text.min(9) }),
              z.object({ id: Text }),
            ]),
          })
          .catchall(z.number())
          .and(z.looseObject({})),
      ),
      { at: { id: "1", owner: "SECRET" } },
    ],
    [
      "in a refused shape that a loose record lets more through, where nobody can ask",
      putAround(
        z.looseRecord(Text.max(1), Text).and(
          z.looseObject({
            at: z.union([
              z.looseObject({ kind: Text, owner: Text.max(3) }),
              z.object({ kind: Text, count: z.number() }),
            ]),
          }),
        ),
      ),
      { at: { kind: "a", count: 1, owner: "SECRET" } },
    ],
    [
      "in a refused shape, beside a loose record of a library that nobody knows",
      hideVendor(
        z.union([
          z.looseObject({ code: Text.max(3), owner: Text }),
          z.looseRecord(z.enum(["id"]), Text),
        ]),
      ),
      { id: "1", code: "abcd", owner: "SECRET" },
    ],
    [
      "beside a record of ArkType that nobody can ask",
      compile(type({ "name?": "string", "[/^x/]": "number" })),
      { x1: 5, owner: "SECRET" },
    ],
    [
      "that a strict object refuses and somebody beside it names, for a library that nobody knows",
      inNobody([
        v.intersect([
          v.strictObject({ id: v.string() }),
          v.object({ owner: v.string() }),
        ]),
        RowInValibot,
      ]),
      { id: "1", owner: "SECRET" },
    ],
    [
      "that a record refuses and somebody beside it names, for a library that nobody knows",
      inNobody([
        v.intersect([
          v.record(v.pipe(v.string(), v.startsWith("x_")), v.string()),
          v.object({ owner: v.string() }),
        ]),
        v.looseObject({ note: v.optional(v.string()) }),
      ]),
      { owner: "SECRET" },
    ],
    [
      "of one of two that are both right, where only one of them can be proved",
      hideVendor(
        z.union([
          z.xor([
            z.looseObject({ id: Text, owner: Text }),
            z.looseObject({ id: z.httpUrl() }),
          ]),
          Row,
        ]),
      ),
      { id: "https://example.com", owner: "SECRET" },
    ],
    [
      "beside a record whose names may be days, for a library that nobody knows",
      inNobody([
        v.record(v.pipe(v.string(), v.isoDate()), v.string()),
        v.looseObject({ id: v.pipe(v.string(), v.email()) }),
      ]),
      { id: "ada@example.com", owner: "SECRET" },
    ],
  ])("%s", async (_, schema, value) => {
    expect(await hear(schema, value)).toEqual(UNKNOWN_SHAPE);
  });

  test("in shapes that an app has written the other way round", async () => {
    const shapes = v.union([
      v.looseObject({ kind: v.literal("a"), title: v.string() }),
      v.looseObject({ kind: v.string(), note: v.optional(v.string()) }),
    ]);

    const schema = inValibot(shapes, {
      overrideSchema: ({ jsonSchema: { anyOf = [], ...others } }) => ({
        ...others,
        ...(anyOf.length > 0 && { anyOf: [...anyOf].reverse() }),
      }),
    });

    const value = { kind: "b", note: "x", title: "SECRET" };

    expect(await hear(schema, value)).toEqual({
      said: { status: "done", result: { kind: "b", note: "x" } },
      errors: [],
    });
  });
});

// Here the library has taken the first shape, and only that one names the title. Whoever is too sure of the other one loses it.
describe("nothing gets lost without a word", () => {
  test.each<[string, Schema, value: unknown]>([
    [
      "what stands beside an object that lets everything through, where nobody can ask",
      putAround(
        z.union([
          z
            .object({ at: z.object({ code: Text }), title: Text })
            .catchall(Text)
            .and(z.looseObject({})),
          z.looseObject({ note: Text.optional() }),
        ]),
      ),
      { at: { code: "1", more: "x" }, title: "Milk" },
    ],
    [
      "the names of a record that nobody can ask, beside a loose object",
      putAround(
        z.union([
          z.looseRecord(
            Text.refine((name) => name === "id"),
            Text,
          ),
          z.looseObject({}),
        ]),
      ),
      { id: "1", size: 5 },
    ],
    [
      // Zod writes a loose record like this one, and that one would say nothing about a title.
      "a title, beside a record that nobody can ask",
      putAround(
        z.union([z.record(Text, z.number()), z.object({ title: Text })]),
      ),
      { title: "Milk" },
    ],
    [
      "a field by its name, in a part that an app has written",
      writePage({
        type: "object",
        properties: { id: Written },
        patternProperties: { "^x_": Written },
      }),
      { page: new Page({ id: "1", x_1: "a" }) },
    ],
    [
      "what stands beside a name that may be too short, where nobody can ask",
      putAround(
        z.union([
          z.looseRecord(Text.min(3), z.number()),
          z.looseObject({ size: z.number().max(3) }),
        ]),
      ),
      { [String.fromCodePoint(0x1f44b).repeat(2)]: "x", size: 5, total: 1 },
    ],
    [
      "a field that a record asks for and that may be missing, where nobody can ask",
      putAround(
        z.union([
          z.looseObject({ id: Text }),
          z.record(z.enum(["id", "title", "note"]), Text.optional()),
        ]),
      ),
      { id: "1", title: "Milk" },
    ],
    [
      "an address that was measured before it was cut",
      z.union([
        z.looseObject({ title: Text, at: Text.min(13).check(z.url()) }),
        z.looseObject({ at: Text }),
      ]),
      { title: "Milk", at: "https://a.b\n\n" },
    ],
    [
      "an object that got one more field",
      z.union([
        z
          .strictObject({ id: Text, title: Text })
          .overwrite((row) => ({ ...row, more: 1 })),
        z.looseObject({ id: Text, more: z.number() }),
      ]),
      { id: "1", title: "Milk" },
    ],
    [
      "a text that was changed in a lazy schema",
      z.union([
        z.looseObject({
          kind: z.lazy(() => Text.min(4).trim()),
          title: Text,
        }),
        z.looseObject({ kind: Text }),
      ]),
      { kind: "abc ", title: "Milk" },
    ],
    [
      "what a strict object lets somebody beside it say",
      z.union([
        z
          .strictObject({ id: Text })
          .and(z.object({ title: Text.min(4).trim() }).catchall(Text)),
        z.looseObject({ id: Text }),
      ]),
      { id: "1", title: "abc ", more: "x" },
    ],
    [
      "an object that was changed in a lazy schema",
      z.union([
        z.looseObject({
          at: z.lazy(() =>
            z
              .looseObject({ code: Text.min(4) })
              .overwrite((row) => ({ ...row, code: "x" })),
          ),
          title: Text,
        }),
        z.looseObject({ at: AnyStep }),
      ]),
      { at: { code: "abcd" }, title: "Milk" },
    ],
    [
      "something that is in itself, and was changed here",
      z.union([
        z.looseObject({ at: Step.overwrite(cutStep), title: Text }),
        z.looseObject({ at: AnyStep }),
      ]),
      { at: { code: "abcd" }, title: "Milk" },
    ],
    [
      "something that is in itself, and was changed here and not there",
      z.union([
        z.looseObject({
          first: Step,
          at: Step.overwrite(cutStep),
          title: Text,
        }),
        z.looseObject({ first: AnyStep, at: AnyStep }),
      ]),
      { first: { code: "abcd" }, at: { code: "abcd" }, title: "Milk" },
    ],
    [
      "a list with a name, that is empty where nobody has given one",
      z.union([
        z.looseObject({ all: Tags, some: Tags.default([]), title: Text }),
        z.looseObject({ all: Tags }),
      ]),
      { all: ["a"], title: "Milk" },
    ],
    [
      "what follows in a list",
      inValibot(
        v.union([
          v.looseTuple([v.string()]),
          v.looseTuple([v.string(), trimmed]),
        ]),
      ),
      ["a", "abc"],
    ],
    [
      "one of some texts, that was changed for Valibot",
      inValibot(
        v.union([
          v.looseObject({ kind: upper, title: v.string() }),
          v.looseObject({ kind: v.string() }),
        ]),
      ),
      { kind: "a", title: "Milk" },
    ],
    ...[
      v.array(upper),
      v.tuple([upper]),
      v.tupleWithRest([], upper),
      v.nullable(upper),
      v.record(v.string(), upper),
      v.record(upper, v.string()),
      v.objectWithRest({}, upper),
      v.variant("kind", [v.object({ kind: v.literal("x"), code: upper })]),
    ].map((kinds): [string, Schema, unknown] => [
      `a text that was changed in one of the kind "${kinds.type}" of Valibot`,
      inValibot(
        v.union([
          v.looseObject({ kinds, title: v.string() }),
          v.looseObject({ note: v.optional(v.string()) }),
        ]),
      ),
      {
        title: "Milk",
        kinds: {
          array: ["a"],
          tuple: ["a"],
          tuple_with_rest: ["a"],
          nullable: "a",
          record: { a: "a" },
          object_with_rest: { a: "a" },
          variant: { kind: "x", code: "a" },
        }[kinds.type],
      },
    ]),
    [
      "a field that a getter has, and that is `undefined`",
      hideVendor(
        type({ code: "string | undefined", title: "string" }).or({
          "note?": "string",
        }),
      ),
      new Lazy(),
    ],
    [
      "a field with a name that a record of ArkType does not take",
      compile(
        type({ "[/^x/]": "number", title: "string" }).or({ "note?": "string" }),
      ),
      { x1: 5, title: "Milk", more: 1 },
    ],
    [
      "a default that its own schema would refuse",
      z.union([
        z.looseObject({
          at: z.object({ code: Text.min(4) }).default({ code: "x" }),
          title: Text,
        }),
        z.looseObject({ at: z.looseObject({ code: Text }) }),
      ]),
      { title: "Milk" },
    ],
    [
      "a field that somebody has made of nothing",
      z
        .union([z.looseObject({ size: Never, title: Text }), Row])
        .and(z.looseRecord(z.enum(["size"]), z.coerce.boolean())),
      { id: "1", title: "Milk" },
    ],
  ])("%s", async (_, schema, value) => {
    expect(await hear(schema, value)).toEqual(UNKNOWN_SHAPE);
  });

  const Filled = z.looseObject({ size: z.number().default(5) });

  const either = z.union([
    z.looseObject({ id: Text, size: Never, title: Text }),
    Row,
  ]);

  const eitherInValibot = v.union([
    v.looseObject({
      id: v.string(),
      size: v.optional(v.never()),
      title: v.string(),
    }),
    RowInValibot,
  ]);

  test.each<[string, Schema]>([
    ["a default of Zod", either.and(Filled)],
    [
      "a number of Zod for one that is wrong",
      either.and(z.looseObject({ size: z.number().catch(5) })),
    ],
    [
      "a number of Valibot for one that is wrong",
      toStandardJsonSchema(
        v.intersect([
          eitherInValibot,
          v.looseObject({ size: v.fallback(v.number(), 5) }),
        ]),
      ),
    ],
    [
      "a default, and the app has written all of it itself",
      writeItself(either.and(Filled), {
        allOf: [
          {
            anyOf: [
              {
                type: "object",
                properties: {
                  id: { type: "string" },
                  size: { not: {} },
                  title: { type: "string" },
                },
                required: ["id", "title"],
              },
              {
                type: "object",
                properties: { id: { type: "string" } },
                required: ["id"],
              },
            ],
          },
          {
            type: "object",
            properties: { size: { type: "number" } },
            required: ["size"],
          },
        ],
      }),
    ],
  ])("beside somebody who puts something there: %s", async (_, schema) => {
    expect(await hear(schema, { id: "1", title: "Milk" })).toEqual(
      UNKNOWN_SHAPE,
    );
  });
});

// Each of these guards a rule that makes Deed sure. Without it nobody hears anything, although everybody could tell.
describe("everybody can tell which one it is", () => {
  const Kinds = z.union([
    z.looseObject({ kind: z.literal("a").default("a"), title: Text }),
    z.looseObject({ kind: z.literal("b").default("b"), owner: Text }),
  ]);

  const KindsInValibot = v.union([
    v.looseObject({
      kind: v.optional(v.literal("a"), "a"),
      title: v.string(),
    }),
    v.looseObject({
      kind: v.optional(v.literal("b"), "b"),
      owner: v.string(),
    }),
  ]);

  const milk = { kind: "a", title: "Milk" };

  test.each<[string, Schema, value: object, heard: unknown]>([
    ["by a kind with a default", Kinds, { ...milk, owner: "SECRET" }, milk],
    [
      "by a record of ArkType in another one",
      type({
        id: "string",
        "[/^note_/]": Strict.or(Sized),
        "+": "reject",
      }),
      { id: "1", note_1: tagged },
      { id: "1", note_1: { title: "Milk", tag_1: { name: "a" } } },
    ],
    [
      "by a record of ArkType in another one, without a second shape",
      type({
        id: "string",
        "[/^note_/]": { title: "string", "[/^tag_/]": "string" },
      }),
      { id: "1", note_1: { title: "Milk", tag_1: "x" } },
      { id: "1", note_1: { title: "Milk", tag_1: "x" } },
    ],
    [
      "by a name that a record misses, beside a text that is cut",
      z
        .object({ id: Text })
        .and(
          z.union([
            z.record(z.enum(["id", "owner"]), Text),
            z.looseObject({ note: Text.min(4).trim() }),
          ]),
        ),
      { id: "1", note: "abc " },
      { id: "1", note: "abc" },
    ],
    [
      "by the names in a part that an app has written",
      writePage({
        anyOf: [
          {
            type: "object",
            properties: {
              x_1: {
                type: "object",
                properties: { name: Written, secret: Written },
              },
            },
            patternProperties: {
              "^x_": { type: "object", properties: { name: { type: "null" } } },
            },
          },
          {
            type: "object",
            patternProperties: { "^x_": WrittenName },
            additionalProperties: false,
          },
        ],
      }),
      { page: new Page({ x_1: { name: "a", secret: "SECRET" } }) },
      { page: { meta: { x_1: { name: "a" } } } },
    ],
    [
      "by a record of ArkType that has itself inside",
      scope({
        node: { id: "string", "child?": "node" },
        tree: { title: "string", "[/^x_/]": "node" },
      }).export().tree,
      { title: "Milk", x_1: { id: "1", child: { id: "2" }, owner: "SECRET" } },
      { title: "Milk", x_1: { id: "1", child: { id: "2" } } },
    ],
    [
      "by the names in a record that an app has written, beside a field with a name",
      writePages({ type: "object", properties: { id: Written } }).Some,
      { x_1: new Page({ id: "1" }) },
      { x_1: { meta: { id: "1" } } },
    ],
    [
      "by a kind with a default, for Valibot",
      toStandardJsonSchema(KindsInValibot),
      { ...milk, owner: "SECRET" },
      milk,
    ],
    [
      "by a kind that comes out of a pipe",
      z.union([
        z.looseObject({ kind: Text.pipe(z.literal("b")), owner: Text }),
        z.looseObject({ kind: z.literal("a"), title: Text }),
      ]),
      { ...milk, owner: "SECRET" },
      milk,
    ],
    [
      "by a date in a list",
      type({ at: "Date", title: "string" })
        .or({ at: "string", "name?": "string" })
        .array(),
      [{ at: date, title: "Milk" }],
      [{ at, title: "Milk" }],
    ],
    [
      "by an expression of ArkType, that has flags",
      type({
        from: type({ code: /^a/i, title: "string" }).or(Coded),
        to: type({ code: /^a/m, title: "string" }).or(Coded),
      }),
      {
        from: { code: "A1", title: "Milk" },
        to: { code: "A1", title: "SECRET" },
      },
      { from: { code: "A1", title: "Milk" }, to: { code: "A1" } },
    ],
    [
      "by two expressions of ArkType",
      type({
        from: type({ code: type(/^a/i).and(/b1$/i), title: "string" }).or(
          Coded,
        ),
        to: type({ code: type(/^a/i).and(/b2$/i), title: "string" }).or(Coded),
        by: type({ code: type(/^c/i).and(/b1$/i), title: "string" }).or(Coded),
      }),
      {
        from: { code: "AB1", title: "Milk" },
        to: { code: "AB1", title: "SECRET" },
        by: { code: "AB1", title: "SECRET" },
      },
      {
        from: { code: "AB1", title: "Milk" },
        to: { code: "AB1" },
        by: { code: "AB1" },
      },
    ],
    [
      "by a check of a whole object, beside another one",
      Row.and(
        z.union([
          Span.extend({ owner: Text }).refine(({ from, to }) => from <= to),
          Span,
        ]),
      ),
      { id: "1", from: 5, to: 1, owner: "SECRET" },
      { id: "1", from: 5, to: 1 },
    ],
    [
      "by a field that is never there, deep in an object that somebody lets through",
      Row.and(
        z.object({
          inside: z.union([
            z.looseObject({
              deeper: z.looseObject({ size: Never }),
              owner: Text,
            }),
            z.looseObject({ deeper: z.looseObject({ size: z.number() }) }),
          ]),
        }),
      ),
      { id: "1", inside: { deeper: { size: 5 }, owner: "SECRET" } },
      { id: "1", inside: { deeper: { size: 5 } } },
    ],
    [
      "by something that is in itself and is missing, beside a text that is cut",
      z.union([
        z.looseObject({ code: Text.min(4).trim(), at: Step, owner: Text }),
        z.looseObject({ code: Text }),
      ]),
      { code: "abc ", owner: "SECRET" },
      { code: "abc " },
    ],
    [
      "by a check of a whole object that leaves others out, beside another one",
      Row.and(
        z.union([
          z
            .object({ ...Span.shape, owner: Text })
            .refine(({ from, to }) => from <= to),
          Span,
        ]),
      ),
      { id: "1", from: 5, to: 1, owner: "SECRET" },
      { id: "1", from: 5, to: 1 },
    ],
    [
      "by what a strict object lets somebody beside it say, for a library that nobody knows",
      hideVendor(
        z.union([
          z
            .strictObject({ id: Text })
            .and(z.object({ title: Text }).catchall(Text)),
          z.object({ id: Text, note: Text.optional() }),
        ]),
      ),
      { id: "1", title: "Milk", more: "x" },
      { id: "1", title: "Milk", more: "x" },
    ],
    [
      "by the library, where two variants with the same kind are both right",
      toStandardJsonSchema(
        v.variant("kind", [
          v.looseObject({ kind: v.literal("a"), title: v.string() }),
          v.looseObject({
            kind: v.literal("a"),
            note: v.optional(v.string()),
          }),
        ]),
      ),
      { kind: "a", title: "Milk", note: "x" },
      { kind: "a", title: "Milk", note: "x" },
    ],
    [
      "by a check of a text that may be `null`, beside one that is cut",
      inValibot(
        v.union([
          v.looseObject({
            code: v.pipe(v.string(), v.minLength(4), v.trim()),
            at: v.nullable(long),
            owner: v.string(),
          }),
          v.looseObject({ code: v.string(), at: v.string() }),
        ]),
      ),
      { code: "abc ", at: "abc", owner: "SECRET" },
      { code: "abc ", at: "abc" },
    ],
    [
      "by a check of a whole object, that has a field with a brand",
      inValibot(
        v.union([
          v.pipe(
            v.looseObject({
              id: v.pipe(v.string(), v.brand("Id")),
              code: v.string(),
              owner: v.string(),
            }),
            v.check(({ id, code }) => id === code),
          ),
          v.looseObject({ id: v.string(), code: v.string() }),
        ]),
      ),
      { id: "1", code: "2", owner: "SECRET" },
      { id: "1", code: "2" },
    ],
    [
      "by a check of a whole object, beside a default that looks like a schema",
      z.object({
        link: z.looseObject({ $ref: Text }).default({ $ref: "#/home" }),
        at: z.union([
          Span.extend({ owner: Text }).refine(({ from, to }) => from <= to),
          Span,
        ]),
      }),
      { at: { from: 5, to: 1, owner: "SECRET" } },
      { link: { $ref: "#/home" }, at: { from: 5, to: 1 } },
    ],
    [
      "by a field that is never there, where JSON has left something out",
      hideVendor(
        z.union([
          z.looseObject({ id: Text, run: Never, owner: Text }),
          z.looseObject({ id: Text, run: z.any() }),
        ]),
      ),
      { id: "1", run: () => {}, owner: "SECRET" },
      { id: "1" },
    ],
    [
      "by names that a record does not take, beside an address",
      hideVendor(
        z.union([
          z.looseObject({ id: z.email() }),
          z.record(Text.regex(/^x/), Text),
        ]),
      ),
      { id: "ada@example.com", owner: "SECRET" },
      { id: "ada@example.com" },
    ],
    [
      "by a name that a record does not take",
      hideVendor(
        z.union([
          z.looseObject({ kind: Text, title: Text }),
          z.record(Text.regex(/^o/), Text),
        ]),
      ),
      milk,
      milk,
    ],
    [
      "by a record whose names are numbers",
      z.union([
        z.object({ id: Text, all: z.record(z.number(), Text) }),
        z.boolean(),
      ]),
      { id: "1", all: { 1: "a" } },
      { id: "1", all: { 1: "a" } },
    ],
    [
      "by a field that only a `toJSON` has written, in a strict object",
      hideVendor(type({ title: "string", "+": "reject" }).or("string")),
      Object.assign(
        Object.create({ toJSON: () => ({ title: "Milk", t: 1 }) }),
        {
          title: "Milk",
        },
      ),
      { title: "Milk" },
    ],
    [
      "in a schema that is in itself, for one shape and another one",
      Tree,
      { title: "Milk", child: { title: "Eggs" }, name: "x", code: "abcd" },
      { title: "Milk", child: { title: "Eggs" }, name: "x", code: "abcd" },
    ],
  ])("%s", async (_, schema, value, heard) => {
    expect(await hear(schema, value)).toEqual({
      said: { status: "done", result: heard },
      errors: [],
    });
  });

  test("what an app says about a schema of Zod is not what it checks", async () => {
    const schema = z.object({ id: Text }).meta({ type: "entity" });

    expect(await hear(schema, { id: "1" })).toEqual({
      said: { status: "done", result: { id: "1" } },
      errors: [],
    });
  });

  test("a loose record says what is in it", async () => {
    const schema = z.looseRecord(
      Text.startsWith("x_"),
      z.looseObject({ a: Text }),
    );

    const value = { x_1: { a: "1", owner: "SECRET" }, owner: "SECRET" };

    expect(await hear(schema, value)).toEqual({
      said: { status: "done", result: { x_1: { a: "1" } } },
      errors: [],
    });
  });
});
