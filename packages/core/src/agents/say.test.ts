import { toStandardJsonSchema } from "@valibot/to-json-schema";
import { type } from "arktype";
import { Schema as EffectSchema } from "effect";
import { action } from "src/action";
import { hear } from "src/agents/hear.fixture";
import { hideVendor } from "src/agents/hideVendor.fixture";
import { say } from "src/agents/say";
import { Deed } from "src/Deed";
import type { JsonSchema } from "src/types/agents/JsonSchema";
import type { Schema } from "src/types/Schema";
import * as v from "valibot";
import { describe, expect, test } from "vitest";
import { z } from "zod";

const SECRET = { id: "1", owner: "ada@example.com" };

/** Lets everything through, and says this about it. */
const custom = (output: { [keyword: string]: unknown }): Schema => ({
  "~standard": {
    version: 1,
    vendor: "mine",
    validate: (value) => ({ value }),
    jsonSchema: { input: () => ({}), output: () => output },
  },
});

describe("an agent hears only what is named, whoever wrote the schema", () => {
  const schemas: { [library: string]: Schema } = {
    zod: z.object({ id: z.string() }),
    "zod, loose": z.looseObject({ id: z.string() }),
    valibot: toStandardJsonSchema(v.object({ id: v.string() })),
    arktype: type({ id: "string" }),
    effect: EffectSchema.toStandardSchemaV1(
      EffectSchema.toStandardJSONSchemaV1(
        EffectSchema.Struct({ id: EffectSchema.String }),
      ),
    ),
  };

  test.each(Object.entries(schemas))("%s", async (_, schema) => {
    expect(await hear(schema, SECRET)).toEqual({
      said: { status: "done", result: { id: "1" } },
      errors: [],
    });
  });

  test("without an output only that it is done", async () => {
    expect(await hear(undefined, SECRET)).toEqual({
      said: { status: "done" },
      errors: [],
    });
  });
});

describe("deeper down, where ArkType keeps everything", () => {
  /** Nothing goes out, and the app hears that nobody knows the shape. */
  const UNKNOWN_SHAPE = {
    said: { status: "done" },
    errors: [expect.stringContaining("Nobody knows which of its shapes it is")],
  };

  test("in lists, and in lists of a certain length", async () => {
    expect(
      (
        await hear(type({ all: type({ id: "string" }).array() }), {
          all: [SECRET, SECRET],
        })
      ).said,
    ).toEqual({ status: "done", result: { all: [{ id: "1" }, { id: "1" }] } });
    expect(
      (await hear(type([{ id: "string" }, "number"]), [SECRET, 5])).said,
    ).toEqual({ status: "done", result: [{ id: "1" }, 5] });
  });

  test("of several shapes only the one that it is", async () => {
    const shape = type({ kind: "'note'", id: "string" }).or({
      kind: "'person'",
      owner: "string",
    });

    expect((await hear(shape, { kind: "note", ...SECRET })).said).toEqual({
      status: "done",
      result: { kind: "note", id: "1" },
    });
    expect((await hear(shape, { kind: "person", ...SECRET })).said).toEqual({
      status: "done",
      result: { kind: "person", owner: "ada@example.com" },
    });
  });

  test("what another shape would name stays here, when this one is meant", async () => {
    const answer = z.union([
      z.record(z.string(), z.number()),
      z.looseObject({ error: z.string() }),
    ]);

    const person = type({ age: "number < 18", school: "string" }).or({
      age: "number >= 18",
      owner: "string",
    });

    expect((await hear(answer, { error: "no", ...SECRET })).said).toEqual({
      status: "done",
      result: { error: "no" },
    });
    expect(
      (await hear(person, { age: 10, school: "one", ...SECRET })).said,
    ).toEqual({ status: "done", result: { age: 10, school: "one" } });
  });

  test("a list of a certain length that may also be missing", async () => {
    const place = z.object({
      point: z.tuple([z.string(), z.number()]).nullable(),
    });

    expect((await hear(place, { point: ["a", 5] })).said).toEqual({
      status: "done",
      result: { point: ["a", 5] },
    });
  });

  test("an answer in an answer takes no longer with each step", async () => {
    type Thread = { text: string; owner?: string; reply?: Thread };

    let looks = 0;

    const text = {
      get type() {
        looks += 1;

        return "string";
      },
    };

    const reply = {
      type: "object",
      properties: {
        text,
        reply: { anyOf: [{ $ref: "#" }, { $ref: "#/$defs/quote" }] },
      },
      required: ["text"],
    };

    const quote = {
      ...reply,
      properties: { ...reply.properties, from: { type: "string" } },
    };

    const nest = (depth: number): Thread => {
      if (depth === 0) {
        return { text: "x" };
      }

      return { text: "x", owner: "ada", reply: nest(depth - 1) };
    };

    const { said, errors } = await hear(
      custom({ ...reply, $defs: { quote } }),
      nest(16),
    );

    expect(errors).toEqual([]);
    expect(JSON.stringify(said)).not.toContain("ada");
    expect(JSON.stringify(said).split('"text"').length).toBe(18);
    // Twice as often with each step would be 65,536 times.
    expect(looks).toBeLessThan(1000);
  });

  test("two shapes that begin in another way, and two that only the case of a letter tells apart", async () => {
    const row = { title: "Milk", email: "SECRET" };

    const either = type({ id: /^usr_/, email: "string" }).or({
      id: /^org_/,
      title: "string",
    });

    expect(await hear(either, { id: "org_1", ...row })).toEqual({
      said: { status: "done", result: { id: "org_1", title: "Milk" } },
      errors: [],
    });

    // ArkType would tell a flag, so here the case does count.
    const cases = type({ id: /^[a-z]+$/, email: "string" }).or({
      id: /^[A-Z]+$/,
      title: "string",
    });

    expect(await hear(cases, { id: "AB", ...row })).toEqual({
      said: { status: "done", result: { id: "AB", title: "Milk" } },
      errors: [],
    });
  });

  test("what JSON Schema does not know about a text keeps nothing back", async () => {
    const answers: [Schema, unknown, unknown?][] = [
      // It was long enough before it was cut.
      [z.string().min(3).trim().nullable(), "a  ", "a"],
      [
        z.object({ id: z.string().min(3).trim() }).nullable(),
        { id: "a  " },
        { id: "a" },
      ],
      // Two for a library, and one for JSON Schema.
      [
        z
          .string()
          .regex(/^.{2,20}$/)
          .nullable(),
        String.fromCodePoint(0x1f44b),
      ],
      [
        z
          .string()
          .regex(/^[a-z]+$/i)
          .nullable(),
        "Milk",
      ],
      [z.union([z.string().regex(/^a/i), z.string().regex(/^b/i)]), "B"],
      [
        z.array(z.string().optional()).nullable(),
        ["a", undefined],
        ["a", null],
      ],
      [
        z.tuple([z.string(), z.number().optional()]).nullable(),
        ["a", undefined],
        ["a", null],
      ],
    ];

    for (const [output, result, heard = result] of answers) {
      expect(await hear(output, result)).toEqual({
        said: { status: "done", result: heard },
        errors: [],
      });
    }
  });

  test("two shapes that are both true name the fields of both", async () => {
    const either = z.union([
      z.looseObject({ id: z.string().regex(/^a/i), email: z.string() }),
      z.looseObject({ id: z.string().regex(/^A/i), title: z.string() }),
      z.looseObject({ id: z.string().regex(/^x/), hash: z.string() }),
    ]);

    const row = { id: "Another", title: "Milk", email: "ada@e.com" };

    expect(await hear(either, { ...row, hash: "SECRET" })).toEqual({
      said: { status: "done", result: row },
      errors: [],
    });
  });

  test("a date that became a text does not give away the fields of another shape", async () => {
    const either = type({ at: "object", title: "string" }).or({
      at: /^x/,
      email: "string",
    });

    const { said, errors } = await hear(either, {
      at: new Date(0),
      title: "Milk",
      email: "ada@e.com",
    });

    expect(said).toEqual({ status: "done" });
    // It is the first one, which says that `at` is an object.
    expect(errors).toEqual([expect.stringContaining("something else than")]);
  });

  test("a record gives only the names that it allows", async () => {
    const row = { name: "Ada", home_phone: "+1", password_hash: "SECRET" };
    const phone = z.templateLiteral([z.string(), "_phone"]);
    const person = z.object({ name: z.string() });

    expect(
      (await hear(person.and(z.looseRecord(phone, z.string())), row)).said,
    ).toEqual({ status: "done", result: { name: "Ada", home_phone: "+1" } });
    expect(
      (await hear(z.looseRecord(z.enum(["name"]), z.any()), row)).said,
    ).toEqual({ status: "done", result: { name: "Ada" } });
    expect((await hear(z.record(z.string(), z.any()), { a: 1 })).said).toEqual({
      status: "done",
      result: { a: 1 },
    });

    const either = z.union([
      z.looseRecord(phone, z.string()),
      z.record(z.enum(["name"]), z.string()),
    ]);

    expect((await hear(either, { name: "Ada" })).said).toEqual({
      status: "done",
      result: { name: "Ada" },
    });
  });

  test("a record beside others gives only the names that it allows", async () => {
    const phones = z.looseRecord(
      z.templateLiteral([z.string(), "_phone"]),
      z.string(),
    );

    const faxes = z.looseRecord(
      z.templateLiteral([z.string(), "_fax"]),
      z.string(),
    );

    const row = { a_phone: "1", a_fax: "2", hash: "a1b2" };
    const error = z.object({ error: z.string() });

    expect((await hear(phones.nullable(), row)).said).toEqual({
      status: "done",
      result: { a_phone: "1" },
    });
    expect((await hear(z.union([error, phones]), row)).said).toEqual({
      status: "done",
      result: { a_phone: "1" },
    });
    expect((await hear(phones.and(faxes), row)).said).toEqual({
      status: "done",
      result: { a_phone: "1", a_fax: "2" },
    });
  });

  test("a record and an object together, or nothing", async () => {
    const phones = z.looseRecord(z.enum(["home", "work"]), z.string());
    const person = z.looseObject({ name: z.string() });
    const row = { home: "1", work: "2", name: "Ada" };

    expect(await hear(phones.and(person).nullable(), row)).toEqual({
      said: { status: "done", result: row },
      errors: [],
    });
  });

  test("for Valibot a strict shape refuses what stands beside it names", async () => {
    const strict = toStandardJsonSchema(
      v.intersect([
        v.looseObject({ note: v.string() }),
        v.union([
          v.strictObject({ id: v.string(), email: v.string() }),
          v.looseObject({ id: v.string() }),
        ]),
      ]),
    );

    const values = { id: "1", note: "n", email: "SECRET" };

    expect(await hear(strict, values)).toEqual({
      said: { status: "done", result: { id: "1", note: "n" } },
      errors: [],
    });

    // For Zod a neighbour may excuse a strict one, so nobody can tell.
    const row = z.looseObject({ note: z.string() });

    const either = z.union([
      z.strictObject({ id: z.string(), email: z.string() }),
      z.looseObject({ id: z.string() }),
    ]);

    // Without a description Zod makes one object of each of the two.
    for (const side of [row, row.describe("one")]) {
      expect(await hear(side.and(either), values)).toEqual(UNKNOWN_SHAPE);
    }
  });

  test("a field that a loose side lets through does not tell the shapes of the other one apart", async () => {
    const row = z.looseObject({ id: z.string() }).meta({ id: "Row" });
    const values = { id: "1", email: "SECRET", role: "x" };

    const either = z.union([
      z.object({ role: z.string().min(3), email: z.string() }),
      z.object({ note: z.string().optional() }),
    ]);

    // The role is too short or missing, so it is not the first one.
    for (const value of [values, { id: "1", email: "SECRET" }]) {
      expect(await hear(row.and(either), value)).toEqual({
        said: { status: "done", result: { id: "1" } },
        errors: [],
      });
    }

    expect(
      await hear(
        z
          .looseObject({ inside: z.looseObject({}) })
          .meta({ id: "Outside" })
          .and(z.object({ inside: either }).describe("inside")),
        { inside: values },
      ),
    ).toEqual({ said: { status: "done", result: { inside: {} } }, errors: [] });
    expect(
      await hear(
        z
          .looseObject({ all: z.array(z.looseObject({})) })
          .meta({ id: "List" })
          .and(z.object({ all: z.array(either) }).describe("all")),
        { all: [values] },
      ),
    ).toEqual({ said: { status: "done", result: { all: [{}] } }, errors: [] });

    const named = z.union([
      z.object({ name: z.string() }),
      z.record(z.string().startsWith("x_"), z.string()),
    ]);

    expect(
      await hear(
        z.looseObject({ id: z.string() }).and(named.describe("named")),
        { id: "1", name: "Ada", hash: "SECRET" },
      ),
    ).toEqual({
      said: { status: "done", result: { id: "1", name: "Ada" } },
      errors: [],
    });
  });

  test("what is in a field that both sides name does not prove a shape either", async () => {
    const strict = z.strictObject({ inside: z.object({ email: z.string() }) });
    const inside = z.object({ note: z.string().optional() });

    // The note forbids the strict one, and the first side lets the email through.
    for (const either of [
      z.union([strict, z.object({ inside })]),
      z.union([strict, z.strictObject({ note: z.string(), inside })]),
    ]) {
      expect(
        await hear(
          z
            .strictObject({ note: z.string(), inside: z.looseObject({}) })
            .describe("first")
            .and(either.describe("second")),
          { note: "n", inside: { email: "SECRET" } },
        ),
      ).toEqual(UNKNOWN_SHAPE);
    }

    const text = { type: "string" };

    const anything = {
      allOf: [
        true,
        {
          anyOf: [
            {
              type: "object",
              properties: { role: { ...text, minLength: 3 }, email: text },
              required: ["role"],
              additionalProperties: false,
            },
            { type: "object", properties: {}, additionalProperties: false },
          ],
        },
      ],
    };

    expect(
      await hear(custom(anything), { role: "x", email: "SECRET" }),
    ).toEqual(UNKNOWN_SHAPE);
  });

  test("whoever lets a field through without a word may have let through what is in it", async () => {
    const inside = z.union([
      z.object({ role: z.string().min(3), email: z.string() }),
      z.object({ note: z.string().optional() }),
    ]);

    const values = { role: "x", email: "SECRET" };

    const row = z.looseObject({ id: z.string() }).describe("row");

    expect(
      await hear(row.and(z.object({ inside }).describe("one")), {
        id: "1",
        inside: values,
      }),
    ).toEqual({
      said: { status: "done", result: { id: "1", inside: {} } },
      errors: [],
    });
    expect(
      await hear(row.and(z.object({ all: z.array(inside) }).describe("some")), {
        id: "1",
        all: [values],
      }),
    ).toEqual({
      said: { status: "done", result: { id: "1", all: [{}] } },
      errors: [],
    });

    // A loose record does so too, and is written like a strict one.
    const flags = z.looseRecord(z.enum(["id"]), z.string()).describe("flags");

    expect(
      await hear(flags.and(inside.describe("either")), {
        id: "1",
        ...values,
      }),
    ).toEqual({ said: { status: "done", result: { id: "1" } }, errors: [] });
  });

  test("whoever asks for more with an `allOf` may still have let a field through", async () => {
    const text = { type: "string" };

    const shapes = {
      anyOf: [["id", "owner"], ["id"]].map((names) => ({
        type: "object",
        properties: Object.fromEntries(names.map((name) => [name, text])),
        required: names,
        additionalProperties: false,
      })),
    };

    const own = { properties: { b: text } };
    const allOf = [{ ...own, additionalProperties: false }];

    for (const side of [
      { type: "object", allOf },
      { ...own, allOf },
    ]) {
      const { said } = await hear(custom({ allOf: [shapes, side] }), {
        ...SECRET,
        b: "2",
      });

      expect(said).toEqual({ status: "done" });
    }
  });

  test("whoever stands beside it with a name of its own lets nothing more through", async () => {
    const closed = z.object({ id: z.string() }).meta({ id: "Closed" });

    // Only its length tells which one it is, and that counts only while nobody else lets more through.
    const either = z
      .union([
        z.object({ a: z.string().max(3) }),
        z.object({ a: z.string().min(4), b: z.string().optional() }),
      ])
      .describe("either");

    const result = { id: "1", a: "a" };

    expect(await hear(closed.and(either), { ...result, c: "SECRET" })).toEqual({
      said: { status: "done", result },
      errors: [],
    });
  });

  test("a record excuses only the names that it takes", async () => {
    const short = v.pipe(v.string(), v.maxLength(2));

    const either = v.union([
      v.intersect([
        v.strictObject({ a: v.string() }),
        v.union([
          v.record(short, v.string()),
          v.object({ b: v.optional(v.string()) }),
        ]),
      ]),
      v.looseObject({ c: v.optional(v.string()) }),
    ]);

    // The strict one refuses the hash, and the record does not take it either.
    expect(
      await hear(toStandardJsonSchema(either), { a: "SECRET", hash: "SECRET" }),
    ).toEqual({ said: { status: "done", result: {} }, errors: [] });
  });

  test("what a library has refused for twins, or for a word that nobody reads, is not it", async () => {
    const text = { type: "string" };
    const email = { type: "object", properties: { email: text } };
    const note = { type: "object", properties: { note: text } };

    // Effect writes `uniqueItems`.
    const lists = custom({
      anyOf: [
        { type: "array", items: email, uniqueItems: true },
        { type: "array", items: note },
      ],
    });

    expect(
      await hear(lists, [{ email: "SECRET" }, { email: "SECRET" }]),
    ).toEqual({ said: { status: "done", result: [{}, {}] }, errors: [] });
    expect(await hear(lists, [{ email: "a" }, { email: "b" }])).toEqual({
      said: { status: "done", result: [{ email: "a" }, { email: "b" }] },
      errors: [],
    });

    const dependent = { ...email, dependentRequired: { email: ["id"] } };

    expect(
      await hear(custom({ anyOf: [dependent, note] }), { email: "SECRET" }),
    ).toEqual(UNKNOWN_SHAPE);
    // Where there is no other shape, nobody has to know what it means.
    expect(await hear(custom(dependent), { email: "a" })).toEqual({
      said: { status: "done", result: { email: "a" } },
      errors: [],
    });
  });

  test("two objects that Zod writes as one may let more through than it says", async () => {
    const code = z.union([
      z.looseObject({ code: z.string().startsWith("DE") }),
      z.object({ name: z.string().optional() }),
    ]);

    const values = { item: { code: "SECRET" } };
    const both = z.looseObject({}).and(z.object({ item: code }));
    const text = z.object({ item: z.string() });

    const either = z.union([
      z.object({ item: z.object({ name: z.string().optional() }) }),
      z.object({ item: z.looseObject({ code: z.string().startsWith("DE") }) }),
    ]);

    for (const schema of [both, both.or(text), z.looseObject({}).and(either)]) {
      expect(await hear(schema, values)).toEqual({
        said: { status: "done", result: { item: {} } },
        errors: [],
      });
    }
  });

  test("a kind tells them apart, also beside a row with more columns", async () => {
    const row = z.looseObject({ id: z.string() }).meta({ id: "Entity2" });

    const kinds = z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("note"), due: z.string() }),
      z.object({ kind: z.literal("task"), isDone: z.boolean() }),
    ]);

    const types = z.discriminatedUnion("type", [
      z.object({ type: z.literal("own"), due: z.string() }),
      z.object({ type: z.literal("shared"), by: z.string() }),
    ]);

    const note = { kind: "note", due: "today" };

    expect(
      await hear(row.and(kinds), { ...note, id: "1", hash: "SECRET" }),
    ).toEqual({
      said: { status: "done", result: { ...note, id: "1" } },
      errors: [],
    });
    expect(await hear(kinds.and(types), { ...note, type: "own" })).toEqual({
      said: { status: "done", result: { ...note, type: "own" } },
      errors: [],
    });
  });

  test("a loose record has other names, so they do not tell it apart", async () => {
    const theme = z.looseRecord(z.enum(["theme"]), z.string());

    const mail = z.looseObject({
      email: z.string().endsWith("@corp.com"),
    });

    expect(
      await hear(z.union([theme, mail]), {
        theme: "dark",
        email: "SECRET",
        size: 5,
      }),
    ).toEqual({
      said: { status: "done", result: { theme: "dark" } },
      errors: [],
    });

    const labels = z.looseObject({
      labels: z.looseRecord(z.enum(["en"]), z.string()),
    });

    expect(
      await hear(
        z.union([labels, z.looseObject({ code: z.string().min(3) })]),
        {
          labels: { en: "Milk", uk: 5 },
          code: "x",
        },
      ),
    ).toEqual({
      said: { status: "done", result: { labels: { en: "Milk" } } },
      errors: [],
    });
  });

  test("a field that one side names, and the record beside it describes, has the names of both", async () => {
    const link = z.object({ href: z.string() });
    const own = z.object({ self: z.object({ title: z.string() }) });
    const self = { href: "/", title: "Self" };

    expect(await hear(z.record(z.string(), link).and(own), { self })).toEqual({
      said: { status: "done", result: { self } },
      errors: [],
    });
  });

  test("a step and a number of fields tell shapes apart", async () => {
    const price = z.union([
      z.looseObject({ price: z.number().multipleOf(5), email: z.string() }),
      z.looseObject({ price: z.number() }),
    ]);

    expect((await hear(price, { price: 2.5, email: "SECRET" })).said).toEqual({
      status: "done",
      result: { price: 2.5 },
    });

    const cents = z.looseObject({ price: z.number().multipleOf(0.1) });

    expect(
      (await hear(z.union([cents, z.null()]), { price: 0.3 })).said,
    ).toEqual({ status: "done", result: { price: 0.3 } });

    const entries = toStandardJsonSchema(
      v.union([
        v.pipe(
          v.looseObject({ id: v.string(), email: v.string() }),
          v.minEntries(3),
        ),
        v.looseObject({ id: v.string() }),
      ]),
    );

    expect((await hear(entries, { id: "1", email: "SECRET" })).said).toEqual({
      status: "done",
      result: { id: "1" },
    });
  });

  test("of the things in a list each side may name something", async () => {
    const lists = z.union([
      z.array(z.object({ id: z.string() })),
      z.array(z.object({ code: z.string() })),
    ]);

    const both = z.array(z.object({ name: z.string() })).and(lists);

    expect(await hear(both, [{ id: "1", name: "Ada" }])).toEqual({
      said: { status: "done", result: [{ id: "1", name: "Ada" }] },
      errors: [],
    });
  });

  test("one or many, also when a word does not fit its expression", async () => {
    const note = z.object({ slug: z.string().regex(/^[a-z]+$/i) });
    const many = [{ slug: "Milk" }];

    for (const other of [z.object({ error: z.string() }), note]) {
      expect(await hear(z.union([z.array(note), other]), many)).toEqual({
        said: { status: "done", result: many },
        errors: [],
      });
    }

    // For ArkType a list is an object, and this one says nothing about what is in it.
    const anything = type([{ slug: /^x/ }, "[]"]).or("object");

    expect((await hear(anything, [SECRET])).said).toEqual({ status: "done" });
  });

  test("two things together, where each says that it is all", async () => {
    const entity = z.object({ id: z.string() }).meta({ id: "Entity" });

    const either = z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("note"), title: z.string() }),
      z.object({ kind: z.literal("task"), isDone: z.boolean() }),
    ]);

    const task = { id: "1", kind: "task", isDone: true };

    for (const output of [
      entity.and(either),
      either.and(entity),
      entity.and(either).nullable(),
      z.array(entity.and(either)),
    ]) {
      const result = output instanceof z.ZodArray ? [task] : task;

      // Nobody needs to ask the library for this.
      for (const schema of [output, hideVendor<unknown, unknown>(output)]) {
        expect(await hear(schema, result)).toEqual({
          said: { status: "done", result },
          errors: [],
        });
      }
    }
  });

  test("a list says no more than its schema", async () => {
    const more = [...["a", 5], { email: "ada@e.com" }];
    const loose = toStandardJsonSchema(v.looseTuple([v.string(), v.number()]));

    expect(await hear(loose, more)).toEqual({
      said: { status: "done", result: ["a", 5] },
      errors: [],
    });

    // It names nobody at all, and lets everybody through.
    expect(await hear(toStandardJsonSchema(v.looseTuple([])), more)).toEqual({
      said: { status: "done", result: [] },
      errors: [],
    });

    const named = z.tuple([z.string()], z.looseObject({ id: z.string() }));

    expect((await hear(named, ["a", SECRET, SECRET])).said).toEqual({
      status: "done",
      result: ["a", { id: "1" }, { id: "1" }],
    });

    const tags = z.array(z.string()).meta({ id: "Tags" });
    const some = z.object({ all: tags, some: tags.min(1) });

    expect((await hear(some, { all: [], some: ["a"] })).said).toEqual({
      status: "done",
      result: { all: [], some: ["a"] },
    });

    // ArkType writes only that there is one or more.
    const table = type(["...", [{ id: "string" }, "[]"], { total: "number" }]);

    const { said, errors } = await hear(table, [SECRET, { total: 1 }]);

    expect(said).toEqual({ status: "done" });
    expect(errors.length).toBe(1);
  });

  test("a record names whatever is in it, but not what is in that", async () => {
    expect(
      (
        await hear(type({ "[string]": { id: "string" } }), {
          one: SECRET,
          two: SECRET,
        })
      ).said,
    ).toEqual({
      status: "done",
      result: { one: { id: "1" }, two: { id: "1" } },
    });
  });

  test("nothing, a missing field, and a tree", async () => {
    const tree = z.object({
      id: z.string(),
      get children() {
        return z.array(tree);
      },
    });

    expect((await hear(type({ "id?": "string" }), {})).said).toEqual({
      status: "done",
      result: {},
    });
    expect(
      (await hear(z.object({ id: z.string().nullable() }), { id: null })).said,
    ).toEqual({ status: "done", result: { id: null } });
    expect(
      (await hear(tree, { ...SECRET, children: [{ ...SECRET, children: [] }] }))
        .said,
    ).toEqual({
      status: "done",
      result: { id: "1", children: [{ id: "1", children: [] }] },
    });
  });
});

describe("only a length tells the shapes apart, and somebody stands beside them", () => {
  const short = z.string().max(3);
  const long = z.string().min(4);
  const other = z.object({ b: z.string() });
  const place = z.object({ city: z.string() });

  const cells = z.looseRecord(z.templateLiteral(["x", z.string()]), z.string());

  /** With a `null` in it, Zod writes the other side beside it, and not into each shape. */
  const oneOf = (more: { [name: string]: z.ZodType }) =>
    z.union([
      z.object({ a: short, ...more }),
      z.object({ a: long, ...more }),
      z.null(),
    ]);

  const schemas: [name: string, schema: Schema, value: object][] = [
    [
      "a record that takes other names",
      z.union([
        cells.and(z.object({ a: short })),
        cells.and(z.object({ a: long })),
      ]),
      { a: "long one", x1: "1" },
    ],
    ["a text", oneOf({}).and(other), { a: "long one", b: "2" }],
    [
      "an object",
      oneOf({}).and(z.object({ place })),
      { a: "long one", place: { city: "Rome" } },
    ],
    [
      "a text, and the shapes have an object",
      oneOf({ place }).and(other),
      { a: "long one", place: { city: "Rome" }, b: "2" },
    ],
    [
      "a text that the shapes have too, and one that they do not have",
      oneOf({ b: z.string() }).and(other.extend({ c: z.string() })),
      { a: "long one", b: "2", c: "3" },
    ],
    [
      "a text, and it is the same once more in a field",
      oneOf({ in: oneOf({}).and(other) }).and(other),
      { a: "long one", in: { a: "long one", b: "1" }, b: "2" },
    ],
    [
      "a text, and nothing fits one of the shapes",
      z
        .union([z.object({ a: short }), z.object({ a: long }), z.never()])
        .and(other),
      { a: "long one", b: "2" },
    ],
  ];

  test.each(schemas)("%s", async (_, schema, value) => {
    expect(await hear(schema, value)).toEqual({
      said: { status: "done", result: value },
      errors: [],
    });
  });
});

describe("what does not fit stays here, and the app hears why", () => {
  test("another type", async () => {
    const { said, errors } = await hear(z.object({ n: z.number() }), {
      n: "secret",
    });

    expect(said).toEqual({ status: "done" });
    expect(errors).toEqual([
      expect.stringContaining("does not fit its output. n:"),
    ]);
  });

  test("what JSON cannot say", async () => {
    const circle: { me?: unknown } = {};

    circle.me = circle;

    const any = z.object({ me: z.any() });

    const steps = function* () {
      yield 1;
    };

    // It throws a text, and no error.
    const odd = { toJSON: () => steps().throw("no") };

    const answers: [result: object, why: string][] = [
      [circle, "circular"],
      [{ me: 5n }, "BigInt"],
      [{ me: odd }, "written as JSON"],
    ];

    for (const [result, why] of answers) {
      const { said, errors } = await hear(any, result);

      expect(said).toEqual({ status: "done" });
      expect(errors).toEqual([expect.stringContaining(why)]);
    }
  });

  test("something that is another thing as JSON", async () => {
    const address = new URL("https://ada:secret@example.com");

    const answers: [Schema, unknown][] = [
      [type({ length: "number" }), [SECRET]],
      [type({ host: "string" }), address],
      [type({ at: { host: "string" } }), { at: address }],
      [custom({ properties: { host: {} } }), address],
      [custom({ type: "object", required: ["host"] }), "secret"],
    ];

    for (const [output, result] of answers) {
      expect(await hear(output, result)).toEqual({
        said: { status: "done" },
        errors: [expect.stringContaining("something else than its schema")],
      });
    }
  });

  test("a number that JSON has no word for says nothing", async () => {
    expect(
      (await hear(custom({ type: "array", items: { type: "number" } }), [NaN]))
        .said,
    ).toEqual({ status: "done", result: [null] });
  });

  test("a function is nothing, and a date is its text", async () => {
    expect((await hear(z.any(), () => 5)).said).toEqual({ status: "done" });
    expect((await hear(z.any(), new Date(0))).said).toEqual({
      status: "done",
      result: "1970-01-01T00:00:00.000Z",
    });
  });

  test("a schema that names something nobody finds lets nothing out", async () => {
    const text = { type: "string" };
    const id = { properties: { id: text } };

    const schemas: [schema: JsonSchema, why: string][] = [
      [{ $ref: "#/$defs/gone" }, "Nobody finds"],
      [{ $ref: "https://example.com/note" }, "Nobody finds"],
      [{ $ref: "#note", ...id }, "Nobody finds"],
      [{ if: { required: ["id"] }, then: id, ...id }, 'what "if" names'],
      [{ dependentSchemas: { id }, ...id }, 'what "dependentSchemas" names'],
      [{ $dynamicRef: "#note", ...id }, 'what "$dynamicRef" names'],
      [{ $recursiveRef: "#", ...id }, 'what "$recursiveRef" names'],
      [{ unevaluatedItems: text, ...id }, 'what "unevaluatedItems" names'],
      [
        { unevaluatedProperties: text, ...id },
        'what "unevaluatedProperties" names',
      ],
      [{ anyOf: [text, { type: "number" }] }, "which of its shapes"],
      [{ type: "object", patternProperties: { "(": {} } }, "read the pattern"],
    ];

    for (const [schema, why] of schemas) {
      const { said, errors } = await hear(custom(schema), SECRET);

      expect(said).toEqual({ status: "done" });
      expect(errors).toEqual([expect.stringContaining(why)]);
    }
  });

  test("a list of `items`, as older schemas say it, lets nothing out", async () => {
    const lists: [items: JsonSchema[], value: unknown][] = [
      [[{ properties: { id: {} } }], [SECRET]],
      [[{ type: "string" }], ["1", SECRET.owner]],
    ];

    for (const [items, value] of lists) {
      const { said, errors } = await hear(
        custom({ type: "array", items }),
        value,
      );

      expect(said).toEqual({ status: "done" });
      expect(errors.length).toBe(1);
    }
  });

  test("a pattern is a name too", async () => {
    expect(
      (
        await hear(
          custom({
            type: "object",
            patternProperties: { "^i": { type: "string" } },
          }),
          SECRET,
        )
      ).said,
    ).toEqual({ status: "done", result: { id: "1" } });
  });

  test("all of several shapes together name more", async () => {
    expect(
      (
        await hear(
          custom({
            allOf: [
              { properties: { id: { type: "string" } }, required: ["id"] },
              { properties: { note: { enum: ["1", "2"] } } },
            ],
          }),
          { ...SECRET, note: "2" },
        )
      ).said,
    ).toEqual({ status: "done", result: { id: "1", note: "2" } });
  });

  test("a schema that breaks", async () => {
    const { said, errors } = await hear(
      {
        "~standard": {
          ...custom({})["~standard"],
          validate: () => {
            throw new Error("boom");
          },
        },
      },
      SECRET,
    );

    expect(said).toEqual({ status: "done" });
    expect(errors).toEqual([expect.stringContaining("itself broke")]);
  });
});

test("a value that is none of the shapes of its own schema lets nothing out", async () => {
  const lying: Schema = {
    "~standard": {
      version: 1,
      vendor: "test",
      validate: (value) => ({ value }),
      jsonSchema: {
        input: () => ({}),
        output: () => ({
          anyOf: [
            { type: "string" },
            { type: "object", properties: { id: { type: "number" } } },
          ],
        }),
      },
    },
  };

  const { said, errors } = await hear(lying, SECRET);

  expect(said).toEqual({ status: "done" });
  expect(errors).toEqual([
    'DeedError: Deed: a result does not fit its output. Nobody knows which of its shapes it is. Give each a field that tells them apart, such as `kind: "note"`.',
  ]);
});

test("a schema that forbids a value names nothing of it", async () => {
  const closed: Schema = {
    "~standard": {
      version: 1,
      vendor: "test",
      validate: (value) => ({ value }),
      jsonSchema: {
        input: () => ({}),
        output: () => ({
          type: "object",
          properties: { id: { type: "string" } },
          additionalProperties: false,
          allOf: [true],
        }),
      },
    },
  };

  expect(await hear(closed, SECRET)).toEqual({
    said: { status: "done", result: { id: "1" } },
    errors: [],
  });
});

test("what needs nothing hears of no selection", () => {
  const bare = action({ describe: "Reads one thing there", kind: "read" });
  const deed = new Deed({ actions: { a: { b: bare } } });

  deed.select({ note: "1" });

  expect(
    say(
      deed,
      { action: bare, known: { root: { type: "object", properties: {} } } },
      { status: "invalid", issues: ["No"] },
    ),
  ).toEqual({ status: "invalid", issues: ["No"] });
});
