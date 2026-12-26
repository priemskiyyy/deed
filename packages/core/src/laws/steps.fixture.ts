import { toStandardJsonSchema } from "@valibot/to-json-schema";
import { type } from "arktype";
import type { Type } from "arktype";
import fc from "fast-check";
import type { Schema } from "src/types/Schema";
import * as v from "valibot";
import { z } from "zod";

/** Something that a library can do to a schema that is there already. */
type Step<Kind> = [words: string, change: (schema: Kind) => Kind];

type Building<Kind, Whole> = {
  values: unknown[];
  starts: [words: string, schema: Kind][];
  steps: Step<Kind>[];
  /** Where a schema can be, and where its value is then. */
  places: Place<Kind, Whole>[];
  library: Making<Whole>;
};

type Place<Kind, Whole> = [
  words: string,
  put: (schema: Kind) => Whole,
  putValue: (value: unknown) => unknown,
];

/** How a library puts its schemas together. */
type Making<Whole> = {
  toSchema: (whole: Whole) => Schema;
  /** Two shapes of an object. Both have a `code`, and only the first one names the secret. */
  toNaming: (code: Whole) => Whole;
  toOther: (code: Whole) => Whole;
  toEither: (shapes: [Whole, Whole]) => Whole;
  /** Where both of them can be. */
  arounds: Place<Whole, Whole>[];
};

/** A schema, a value for it, and how somebody would say it out loud. */
type Case = { words: string; create: () => Schema; value: unknown };

/** Two shapes for one value, in any order. */
type Pair = {
  words: string;
  create: () => {
    naming: Schema;
    other: Schema;
    either: Schema;
    whole: Schema;
  };
  value: { code: unknown; secret: string };
  /** The value where the schema is the whole one. */
  wholeValue: unknown;
};

type Cases = { cases: fc.Arbitrary<Case>; pairs: fc.Arbitrary<Pair> };

/** Every text here is right for somebody, and nearly right for somebody else. */
const TEXTS = [
  "",
  "x",
  "abc",
  "ABC",
  "abcd",
  "a b",
  "a\nb",
  " abc ",
  "a1",
  "YWJj",
  "YQ==",
  "YQ",
  "https://a.b",
  "https://a.b/(",
  "a@b.co",
  "abc@b.co",
  "2024-02-29",
  "DE89370400440532013000",
  "DE90370400440532013000",
  "123e4567-e89b-42d3-a456-426614174000",
  '{"a":1}',
  String.fromCodePoint(0x1f44b).repeat(2),
];

const NUMBERS = [0, 1, 2, 3, 4, 5, 6, 9, 12, 0.3, 1.5, -1];

const isEven = (value: string) => value.length % 2 === 0;
const cut = (value: string) => value.trim();
const halve = (value: number) => value / 2;

/** A codec that changes nothing, and that nobody can see through. */
const COPIES = {
  decode: (text: string) => text,
  encode: (text: string) => text,
};

/** Changes a schema up to three times, and puts it somewhere. */
const build = <Kind, Whole>({
  values,
  starts,
  steps,
  places,
  library: { toSchema, toNaming, toOther, toEither, arounds },
}: Building<Kind, Whole>): Cases => {
  const changed = fc
    .record({
      start: fc.constantFrom(...starts),
      changes: fc.array(fc.constantFrom(...steps), { maxLength: 3 }),
    })
    .map(({ start: [name, schema], changes }) => ({
      words: [name, ...changes.map(([words]) => words)].join(", "),
      create: () =>
        changes.reduce((built, [, change]) => change(built), schema),
    }));

  const place = fc.constantFrom(...places);
  const around = fc.constantFrom(...arounds);
  const value = fc.constantFrom(...values);

  return {
    cases: fc
      .record({ one: changed, place, value })
      .map(({ one, place: [where, put, putValue], value: inside }) => ({
        words: `${one.words}, ${where}`,
        create: () => toSchema(put(one.create())),
        value: putValue(inside),
      })),
    pairs: fc
      .record({
        one: changed,
        other: changed,
        place,
        around,
        value,
        isFirst: fc.boolean(),
      })
      .map(
        ({
          one,
          other,
          place: [where, put, putValue],
          around: [whereBoth, putBoth, putBothValue],
          value: inside,
          isFirst,
        }) => {
          const pair = { code: putValue(inside), secret: "SECRET" };

          return {
            words: `${whereBoth}, ${where}, ${isFirst ? "first" : "last"}: ${one.words} | ${other.words}`,
            create: () => {
              const naming = toNaming(put(one.create()));
              const without = toOther(put(other.create()));

              const either = toEither(
                isFirst ? [naming, without] : [without, naming],
              );

              return {
                naming: toSchema(naming),
                other: toSchema(without),
                either: toSchema(either),
                whole: toSchema(putBoth(either)),
              };
            },
            value: pair,
            wholeValue: putBothValue(pair),
          };
        },
      ),
  };
};

const same = <Value>(value: Value) => value;
const inField = (value: unknown) => ({ a: value });
const inList = (value: unknown) => [value];
const beside = (value: unknown) => ({ a: value, b: 1 });

const asName = (value: unknown) => ({
  [typeof value === "string" ? value : JSON.stringify(value)]: 1,
});

const ZOD: Making<z.ZodType> = {
  toSchema: same,
  toNaming: (code) => z.looseObject({ code, secret: z.string() }),
  toOther: (code) => z.looseObject({ code }),
  toEither: (shapes) => z.union(shapes),
  arounds: [
    ["alone", same, same],
    ["or nothing", (whole) => whole.optional(), same],
    ["or null", (whole) => whole.nullable(), same],
    ["with words", (whole) => whole.describe("a pair"), same],
    ["read only", (whole) => whole.readonly(), same],
    ["lazy", (whole) => z.lazy(() => whole), same],
    ["with a fallback", (whole) => whole.catch(null), same],
    ["beside another one", (whole) => whole.and(z.looseObject({})), same],
    ["or yes", (whole) => z.union([z.boolean(), whole]), same],
    ["in a field", (whole) => z.object({ a: whole }), inField],
    [
      "in a field, or not",
      (whole) => z.object({ a: whole.optional() }),
      inField,
    ],
    ["in a list", (whole) => z.array(whole), inList],
    ["in a record", (whole) => z.record(z.string(), whole), inField],
  ],
};

type ZodText = z.ZodType<string>;
type ZodNumber = z.ZodType<number>;

const checkText = (check: z.core.$ZodCheck<string>) => (schema: ZodText) =>
  schema.check(check);

const checkNumber = (check: z.core.$ZodCheck<number>) => (schema: ZodNumber) =>
  schema.check(check);

const ZOD_PLACES: Place<z.ZodType<string | number>, z.ZodType>[] = [
  ["alone", same, same],
  ["in a field", (a) => z.object({ a }), inField],
  ["in a field, or not", (a) => z.object({ a: a.optional() }), inField],
  [
    "in one of two fields, and then alone",
    (a) =>
      z
        .looseObject({ a })
        .refine((value) => Object.keys(value).length > 1)
        .pipe(z.object({ a: z.any() })),
    beside,
  ],
  ["in a list", (a) => z.array(a).min(1), inList],
  ["behind a number", (a) => z.tuple([z.number()], a), (value) => [1, value]],
  ["first of two", (a) => z.tuple([a, z.number().optional()]), inList],
  ["or nothing", (a) => z.lazy(() => a.nullable()), same],
  ["or yes", (a) => z.union([a, z.boolean()]), same],
  ["in a record", (a) => z.record(z.string(), a), inField],
];

const ZOD_NAMES: Place<ZodText, z.ZodType>[] = [
  ["as a name", (a) => z.record(a, z.number()), asName],
  ["as a name that is missing", (a) => z.record(a, z.number()), () => ({})],
  ["as a name of some", (a) => z.looseRecord(a, z.string()), asName],
];

const ZOD_TEXT = build<ZodText, z.ZodType>({
  library: ZOD,
  values: TEXTS,
  places: [...ZOD_PLACES, ...ZOD_NAMES],
  starts: [
    ["text", z.string()],
    ["min 3", z.string().min(3)],
    ["starts with a, then min 3", z.string().startsWith("a").min(3)],
    ["email", z.email()],
    ["url", z.url()],
    ["url from a", z.url().startsWith("a")],
    ["base64 from a", z.base64().startsWith("a")],
    ["uuid", z.uuid()],
    ["date", z.iso.date()],
    ["own format", z.stringFormat("url", isEven)],
    ["template", z.templateLiteral(["a", z.number()])],
    ["one of three", z.enum(["abc", "x", "a1"])],
    ["x", z.literal("x")],
    ["codec", z.codec(z.string().min(4), z.string(), COPIES)],
  ],
  steps: [
    ["min 3", checkText(z.minLength(3))],
    ["max 4", checkText(z.maxLength(4))],
    ["length 4", checkText(z.length(4))],
    ["/^a/", checkText(z.regex(/^a/))],
    ["/^A/i", checkText(z.regex(/^A/i))],
    ["/a.b/s", checkText(z.regex(/a.b/s))],
    ["b after 1", checkText(z.includes("b", { position: 1 }))],
    ["ends with c", checkText(z.endsWith("c"))],
    ["trim", checkText(z.trim())],
    ["even", (schema) => schema.refine(isEven)],
    ["default x", (schema) => schema.default("x")],
    ["catch x", (schema) => schema.catch("x")],
    ["into text", (schema) => schema.pipe(z.string())],
    ["into max 4", (schema) => schema.pipe(z.string().max(4))],
    ["read only", (schema) => schema.readonly()],
    ["said to be short", (schema) => schema.meta({ minLength: 1 })],
    ["said to be long", (schema) => schema.meta({ minLength: 9 })],
  ],
});

const ZOD_NUMBER = build<ZodNumber, z.ZodType>({
  library: ZOD,
  values: NUMBERS,
  places: [
    ...ZOD_PLACES,
    ["as a name", (a) => z.record(a, z.number()), asName],
  ],
  starts: [
    ["number", z.number()],
    ["whole", z.int()],
    ["min 2 and whole", z.number().min(2).int()],
    ["steps of 2 and 3", z.number().multipleOf(2).multipleOf(3)],
    ["1 or 3", z.literal([1, 3])],
  ],
  steps: [
    ["min 3", checkNumber(z.gte(3))],
    ["below 5", checkNumber(z.lt(5))],
    ["above 1", checkNumber(z.gt(1))],
    ["steps of 2", checkNumber(z.multipleOf(2))],
    ["steps of 3", checkNumber(z.multipleOf(3))],
    ["half of it", checkNumber(z.overwrite(halve))],
    ["default 1", (schema) => schema.default(1)],
    ["catch 1", (schema) => schema.catch(1)],
    ["into number", (schema) => schema.pipe(z.number())],
  ],
});

/** A default also takes `undefined`. */
type ValibotText = v.GenericSchema<string | undefined, string>;
type ValibotNumber = v.GenericSchema<number | undefined, number>;

const VALIBOT: Making<v.GenericSchema> = {
  toSchema: (whole) => toStandardJsonSchema(whole),
  toNaming: (code) => v.looseObject({ code, secret: v.string() }),
  toOther: (code) => v.looseObject({ code }),
  toEither: (shapes) => v.union(shapes),
  arounds: [
    ["alone", same, same],
    ["or nothing", (whole) => v.optional(whole), same],
    ["or undefined", (whole) => v.undefinedable(whole), same],
    ["or null", (whole) => v.nullable(whole), same],
    ["or neither", (whole) => v.nullish(whole), same],
    [
      "with words",
      (whole) => v.pipe(whole, v.description("a pair"), v.readonly()),
      same,
    ],
    ["lazy", (whole) => v.lazy(() => whole), same],
    ["with a fallback", (whole) => v.fallback(whole, null), same],
    [
      "beside another one",
      (whole) => v.intersect([whole, v.looseObject({})]),
      same,
    ],
    ["or yes", (whole) => v.union([v.boolean(), whole]), same],
    ["in a field", (whole) => v.object({ a: whole }), inField],
    [
      "in a field, or not",
      (whole) => v.object({ a: v.exactOptional(whole) }),
      inField,
    ],
    ["in a list", (whole) => v.array(whole), inList],
    ["in a record", (whole) => v.record(v.string(), whole), inField],
  ],
};

const VALIBOT_PLACES: Place<ValibotText | ValibotNumber, v.GenericSchema>[] = [
  ["one of one", (a) => v.union([a]), same],
  ["twice", (a) => v.intersect([a, a]), same],
  ["in a field", (a) => v.object({ a }), inField],
  [
    "in a strict field, or not",
    (a) => v.strictObject({ a: v.optional(a) }),
    inField,
  ],
  [
    "in one of two fields, and then alone",
    (a) =>
      v.pipe(v.looseObject({ a }), v.minEntries(2), v.object({ a: v.any() })),
    beside,
  ],
  ["in a list", (a) => v.pipe(v.array(a), v.minLength(1)), inList],
  ["first", (a) => v.looseTuple([a]), inList],
  ["or nothing", (a) => v.lazy(() => v.nullable(a)), same],
  ["in a lazy one", (a) => v.lazy(() => a), same],
  ["or yes", (a) => v.union([a, v.boolean()]), same],
  ["in a record", (a) => v.record(v.string(), a), inField],
  [
    "behind a number",
    (a) => v.tupleWithRest([v.number()], a),
    (value) => [1, value],
  ],
  ["beside fields", (a) => v.objectWithRest({}, a), inField],
];

const addText =
  (item: v.PipeItem<string, string, v.BaseIssue<unknown>>) =>
  (schema: ValibotText): ValibotText =>
    v.pipe(schema, item);

const addNumber =
  (item: v.PipeItem<number, number, v.BaseIssue<unknown>>) =>
  (schema: ValibotNumber): ValibotNumber =>
    v.pipe(schema, item);

const VALIBOT_TEXT = build<ValibotText, v.GenericSchema>({
  library: VALIBOT,
  values: TEXTS,
  places: VALIBOT_PLACES,
  starts: [
    ["text", v.string()],
    ["email", v.pipe(v.string(), v.email())],
    ["url", v.pipe(v.string(), v.url())],
    ["base64", v.pipe(v.string(), v.base64())],
    ["uuid", v.pipe(v.string(), v.uuid())],
    ["date", v.pipe(v.string(), v.isoDate())],
    ["one of three", v.picklist(["abc", "x", "a1"])],
    ["x", v.literal("x")],
  ],
  steps: [
    ["min 3", addText(v.minLength(3))],
    ["max 3", addText(v.maxLength(3))],
    ["length 4", addText(v.length(4))],
    ["/^a/", addText(v.regex(/^a/))],
    ["/^[Aa]/", addText(v.regex(/^(?:A|a)/))],
    ["email", addText(v.email())],
    ["url", addText(v.url())],
    ["starts with a", addText(v.startsWith("a"))],
    ["ends with c", addText(v.endsWith("c"))],
    ["not abc", addText(v.notValue("abc"))],
    ["trim", addText(v.trim())],
    ["into text", addText(v.string())],
    [
      "over a function into text",
      (schema) => v.pipe(schema, v.transform(cut), v.string()),
    ],
    ["default x", (schema) => v.optional(schema, "x")],
    ["fallback x", (schema) => v.fallback(schema, "x")],
    ["said to be short", addText(v.metadata({ minLength: 1 }))],
    ["said to be long", addText(v.metadata({ minLength: 9 }))],
  ],
});

const VALIBOT_NUMBER = build<ValibotNumber, v.GenericSchema>({
  library: VALIBOT,
  values: NUMBERS,
  places: VALIBOT_PLACES,
  starts: [
    ["number", v.number()],
    ["whole", v.pipe(v.number(), v.integer())],
    ["1 or 3", v.picklist([1, 3])],
  ],
  steps: [
    ["min 3", addNumber(v.minValue(3))],
    ["below 5", addNumber(v.ltValue(5))],
    ["steps of 2", addNumber(v.multipleOf(2))],
    ["steps of 3", addNumber(v.multipleOf(3))],
    ["half of it", addNumber(v.transform(halve))],
    ["into number", addNumber(v.number())],
    ["fallback 1", (schema) => v.fallback(schema, 1)],
  ],
});

type ArkText = Type<string>;
type ArkNumber = Type<number>;

const addArkText = (other: ArkText) => (schema: ArkText) => schema.and(other);

const addArkNumber = (other: ArkNumber) => (schema: ArkNumber) =>
  schema.and(other);

/** Fields that nobody has named one by one, beside one with a name. */
const nameOthers = (whole: Type) => type({ "id?": "string", "[/^a/]": whole });

const ARK: Making<Type> = {
  toSchema: same,
  toNaming: (code) => type({ code, secret: "string" }),
  // Without a field of its own it would take the place of the other one.
  toOther: (code) => type({ code, "note?": "string" }),
  toEither: ([one, other]) => one.or(other),
  arounds: [
    ["alone", same, same],
    ["or null", (whole) => whole.or("null"), same],
    ["with words", (whole) => whole.describe("a pair"), same],
    ["beside another one", (whole) => whole.and({ "more?": "string" }), same],
    ["in a field", (whole) => type({ a: whole }), inField],
    ["in a field, or not", (whole) => type({ "a?": whole }), inField],
    ["in a list", (whole) => whole.array(), inList],
    ["in a record", (whole) => type({ "[string]": whole }), inField],
    [
      "in a record in another one",
      (whole) => nameOthers(nameOthers(whole)),
      (value) => inField(inField(value)),
    ],
  ],
};

const ARK_PLACES: Place<ArkText | ArkNumber, Type>[] = [
  ["alone", same, same],
  ["in a field", (a) => type({ a }), inField],
  ["in a field, or not", (a) => type({ "a?": a }), inField],
  ["in a list", (a) => type([a]), inList],
  ["in a record", (a) => type({ "[string]": a }), inField],
  ["or nothing", (a) => type(a, "|", "null"), same],
];

const ARK_TEXT = build<ArkText, Type>({
  library: ARK,
  values: TEXTS,
  places: [
    ...ARK_PLACES,
    ["as a name", (a) => type.Record(a, "number"), asName],
    ["cut", (a) => a.pipe(cut).to("string"), same],
    ["cut in a field", (a) => type({ a: a.pipe(cut).to(/^a/) }), inField],
  ],
  starts: [
    ["text", type("string")],
    ["email", type("string.email")],
    ["url", type("string.url")],
    ["date", type("string.date")],
    ["json", type("string.json")],
    ["base64", type("string.base64")],
    ["uuid", type("string.uuid")],
  ],
  steps: [
    ["min 3", addArkText(type("string >= 3"))],
    ["max 4", addArkText(type("string <= 4"))],
    ["/^a/", addArkText(type(/^a/))],
    ["/^A/i", addArkText(type(/^A/i))],
    ["/a.b/s", addArkText(type(/a.b/s))],
    ["letters", addArkText(type("string.alpha"))],
    ["email", addArkText(type("string.email"))],
    ["url", addArkText(type("string.url"))],
    ["regex", addArkText(type("string.regex"))],
    ["even", (schema) => schema.narrow(isEven)],
  ],
});

const ARK_NUMBER = build<ArkNumber, Type>({
  library: ARK,
  values: NUMBERS,
  places: ARK_PLACES,
  starts: [
    ["number", type("number")],
    ["whole", type("number.integer")],
    ["steps of 2", type("number % 2")],
  ],
  steps: [
    ["min 3", addArkNumber(type("number >= 3"))],
    ["below 9", addArkNumber(type("number < 9"))],
    ["steps of 3", addArkNumber(type("number % 3"))],
    ["not 4", (schema) => schema.and(type("number != 4"))],
    ["not 5", (schema) => schema.narrow((value) => value !== 5)],
  ],
});

const join = (one: Cases, other: Cases): Cases => ({
  cases: fc.oneof(one.cases, other.cases),
  pairs: fc.oneof(one.pairs, other.pairs),
});

/** Random schemas of each library, each with a value that may be right for it. */
export const CASES = {
  zod: join(ZOD_TEXT, ZOD_NUMBER),
  valibot: join(VALIBOT_TEXT, VALIBOT_NUMBER),
  arktype: join(ARK_TEXT, ARK_NUMBER),
};
