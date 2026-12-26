import { toStandardJsonSchema } from "@valibot/to-json-schema";
import { type } from "arktype";
import { Schema as EffectSchema } from "effect";
import { hear } from "src/agents/hear.fixture";
import type { Schema } from "src/types/Schema";
import * as v from "valibot";
import { describe, expect, test } from "vitest";
import { z } from "zod";

const SECRET = "SECRET";

const UNNAMED = {
  said: { status: "done" },
  errors: [expect.stringContaining("does not say what is in it")],
};

const UNKNOWN_SHAPE = {
  said: { status: "done" },
  errors: [expect.stringContaining("tells them apart")],
};

const MISFIT = {
  said: { status: "done" },
  errors: [expect.stringContaining("something else than its schema says")],
};

const done = (result: unknown) => ({
  said: { status: "done", result },
  errors: [],
});

class User {
  id = "1";
  passwordHash = SECRET;
}

describe("a schema that says nothing about what is in it", () => {
  const { Struct, String: Text, Unknown, instanceOf } = EffectSchema;
  const { toStandardJSONSchemaV1, toStandardSchemaV1 } = EffectSchema;

  // ArkType and Effect write `{}` for what they cannot write, and for what may be anything.
  test.each<[string, Schema, unknown]>([
    [
      "ArkType, a pipe",
      type({ id: "string" }).pipe((row) => ({ ...row, url: `/${row.id}` })),
      { id: "1", owner: SECRET },
    ],
    [
      "ArkType, a class",
      type({ user: type.instanceOf(User) }),
      { user: new User() },
    ],
    [
      "ArkType, some of a class",
      type({ users: type.instanceOf(User).array() }),
      { users: [new User()] },
    ],
    ["ArkType, any object", type({ user: "object.json" }), { user: { a: 1 } }],
    ["ArkType, any list", type({ all: "Array" }), { all: [SECRET] }],
    [
      "ArkType, any object of all",
      type({ user: "object" }),
      { user: { a: SECRET } },
    ],
    [
      "ArkType, something in the middle of a list",
      type(["string", "...", "string[]", "number"]),
      ["a", SECRET, 1],
    ],
    [
      "Effect, something in the middle of a list",
      EffectSchema.toStandardSchemaV1(
        EffectSchema.toStandardJSONSchemaV1(
          EffectSchema.TupleWithRest(EffectSchema.Tuple([Text]), [
            Unknown,
            Text,
          ]),
        ),
      ),
      ["a", SECRET, "b"],
    ],
    ["ArkType, words", type("unknown").describe("A user"), new User()],
    [
      "Effect, a class",
      toStandardSchemaV1(
        toStandardJSONSchemaV1(Struct({ user: instanceOf(User) })),
      ),
      { user: new User() },
    ],
    [
      "Effect, a record",
      toStandardSchemaV1(
        toStandardJSONSchemaV1(
          Struct({ user: EffectSchema.Record(Text, Unknown) }),
        ),
      ),
      { user: { owner: SECRET } },
    ],
    ["Zod", z.object({ user: z.unknown() }), { user: { owner: SECRET } }],
    [
      "Zod, in a record",
      z.record(z.string(), z.any()),
      { user: { owner: SECRET } },
    ],
    [
      "Valibot",
      toStandardJsonSchema(v.object({ all: v.array(v.any()) })),
      { all: [[SECRET]] },
    ],
  ])("%s", async (_, output, result) => {
    expect(await hear(output, result)).toEqual(UNNAMED);
  });

  test("a text, a number and nothing are named by their field", async () => {
    const at = new Date(0);

    expect(await hear(type({ at: "Date" }), { at })).toEqual(
      done({ at: "1970-01-01T00:00:00.000Z" }),
    );
    expect(
      await hear(z.object({ all: z.array(z.unknown()) }), {
        all: ["a", 1, null, {}, []],
      }),
    ).toEqual(done({ all: ["a", 1, null, {}, []] }));
    expect(await hear(z.record(z.string(), z.any()), { a: 1 })).toEqual(
      done({ a: 1 }),
    );
    // Also the rest of a list.
    expect(await hear(type(["string", "...", "Date[]"]), ["a", at])).toEqual(
      done(["a", "1970-01-01T00:00:00.000Z"]),
    );
  });

  test("whoever says that anything may be in it gets anything", async () => {
    const result = { all: [{ a: { b: [1] } }] };

    expect(await hear(z.object({ all: z.json() }), result)).toEqual(
      done(result),
    );
  });

  // `{}` may be a date and an `unknown`, and only the library knows which of the two.
  test.each<[string, Schema, { [name: string]: unknown }]>([
    [
      "a date",
      type({ id: "string", at: "null" }).or({
        id: "string",
        at: "Date",
        owner: "string",
      }),
      { id: "1", at: null },
    ],
    [
      "a big number",
      type({ size: "bigint", owner: "string" }).or({ size: "number" }),
      { size: 5 },
    ],
    [
      "a list of dates",
      type({ days: "Date[]", owner: "string" }).or({ days: "string[]" }),
      { days: ["Monday"] },
    ],
    [
      "a record of dates",
      type({ "[string]": "Date" }).or({ id: "string" }),
      { id: "1" },
    ],
    [
      "a date or nothing",
      type({ at: "Date | null", owner: "string" }).or({ at: "string" }),
      { at: "tomorrow" },
    ],
    [
      "a list of dates or nothing",
      type({ days: "(Date | null)[]", owner: "string" }).or({
        days: "string[]",
      }),
      { days: ["Monday"] },
    ],
    [
      "a class or nothing",
      type({ user: type.instanceOf(User).or("null"), owner: "string" }).or({
        user: { name: "string" },
      }),
      { user: { name: "Ada" } },
    ],
  ])("it does not prove a shape: %s", async (_, output, result) => {
    expect(await hear(output, result)).toEqual(done(result));
    expect(await hear(output, { ...result, owner: SECRET })).toEqual(
      done(result),
    );
  });

  test("and it is no certain no either, so what it names does not get lost without a word", async () => {
    const { Union, optional } = EffectSchema;

    const valibot = v.union([
      v.object({ key: v.string(), value: v.unknown() }),
      v.object({ key: v.string(), note: v.optional(v.string()) }),
    ]);

    const effect = toStandardSchemaV1(
      toStandardJSONSchemaV1(
        Union([
          Struct({ key: Text, value: Unknown }),
          Struct({ key: Text, note: optional(Text) }),
        ]),
      ),
    );

    const arktype = type({ key: "string", value: "unknown" }).or({
      key: "string",
      "note?": "string",
    });

    const zod = z.union([
      z.looseObject({ key: z.string(), value: z.unknown() }),
      z.looseObject({ key: z.string(), note: z.string().optional() }),
    ]);

    const row = { key: "theme", value: "dark" };

    for (const output of [toStandardJsonSchema(valibot), arktype, zod]) {
      expect(await hear(output, row)).toEqual(done(row));
    }

    // Nobody asks Effect, so nobody knows.
    expect(await hear(effect, row)).toEqual(UNKNOWN_SHAPE);
  });
});

describe("what JSON has made something else of", () => {
  test("a list may be an object without fields that have to be there, for ArkType", async () => {
    const tagged = type({ tags: "string[]" });
    const named = type({ tags: { "count?": "number" }, title: "string" });
    const note = { tags: ["a"], title: "Milk" };

    expect(named.allows(note)).toBe(true);
    expect(await hear(tagged.or(named), note)).toEqual(MISFIT);
  });

  test("a date is no text for whoever has checked it", async () => {
    const { Struct, Date: Moment, String: Text } = EffectSchema;

    const effect = EffectSchema.toStandardSchemaV1(
      EffectSchema.toStandardJSONSchemaV1(
        EffectSchema.Union([
          Struct({ at: Text, owner: Text }),
          Struct({ at: Moment, id: Text }),
        ]),
      ),
    );

    const arktype = type({ at: "string", owner: "string" }).or({
      at: "Date",
      id: "string",
    });

    const row = { at: new Date(0), id: "1" };
    const said = done({ at: "1970-01-01T00:00:00.000Z", id: "1" });

    // Without an owner it is not the first one.
    expect(await hear(effect, row)).toEqual(said);
    expect(await hear(arktype, row)).toEqual(said);
    // Effect takes the owner away, and ArkType keeps it.
    expect(await hear(effect, { ...row, owner: SECRET })).toEqual(said);
    expect(await hear(arktype, { ...row, owner: SECRET })).toEqual(said);
  });

  test("a number that is none in JSON", async () => {
    const either = toStandardJsonSchema(
      v.union([
        v.looseObject({ id: v.string(), limit: v.number() }),
        v.looseObject({ limit: v.null(), owner: v.string() }),
      ]),
    );

    // `null` is all that JSON says, and the library has seen the number.
    expect(
      await hear(either, { id: "1", limit: Infinity, owner: SECRET }),
    ).toEqual(done({ id: "1", limit: null }));
    expect(await hear(either, { id: "1", limit: 5, owner: SECRET })).toEqual(
      done({ id: "1", limit: 5 }),
    );

    const lists = toStandardJsonSchema(
      v.union([
        v.looseObject({ id: v.string(), limits: v.array(v.number()) }),
        v.looseObject({ limits: v.array(v.null()), owner: v.string() }),
      ]),
    );

    expect(
      await hear(lists, { id: "1", limits: [Infinity], owner: SECRET }),
    ).toEqual(done({ id: "1", limits: [null] }));
  });

  test("a field that is there and `undefined`", async () => {
    const result = { id: "1", owner: SECRET, note: undefined };

    // The strict ones refuse it for the note.
    expect(
      await hear(
        z.union([
          z.strictObject({ id: z.string(), owner: z.string() }),
          z.looseObject({ id: z.string() }),
        ]),
        result,
      ),
    ).toEqual(done({ id: "1" }));
    expect(
      await hear(
        type({ "+": "reject", id: "string", owner: "string" }).or({
          id: "string",
          "n?": "number",
        }),
        result,
      ),
    ).toEqual(done({ id: "1" }));
    // ArkType also where it names the note, because it may only be missing.
    expect(
      await hear(
        type({ id: "string", "note?": "string", owner: "string" }).or({
          id: "string",
          "n?": "number",
        }),
        result,
      ),
    ).toEqual(done({ id: "1" }));
    // So does a record of texts.
    expect(
      await hear(
        z.union([
          z.record(z.string(), z.string()),
          z.looseObject({ id: z.string() }),
        ]),
        result,
      ),
    ).toEqual(done({ id: "1" }));
    // Whoever names it may leave it out.
    expect(
      await hear(
        z.union([
          z.object({ id: z.string(), note: z.string().optional() }),
          z.object({ id: z.string(), title: z.string() }),
        ]),
        { id: "1", note: undefined },
      ),
    ).toEqual(done({ id: "1" }));
  });

  const texts = z.union([
    z.object({ meta: z.record(z.string(), z.string()), owner: z.string() }),
    z.looseObject({ meta: z.unknown() }),
  ]);

  const last = { at: new Date(0), id: "1", owner: SECRET };
  const hole: string[] = [];

  hole.length = 1;

  class Note {
    at = new Date(0);
    owner = SECRET;
    #kind = "note";

    get kind() {
      return this.#kind;
    }
  }

  // Each of them is the second shape for its library, and JSON alone looks like the first one, which names an owner.
  test.each<[string, Schema, result: unknown, heard: object]>([
    [
      "below somebody who writes itself",
      type({
        last: type({ at: "string", owner: "string" }).or({
          at: "Date",
          id: "string",
        }),
      }),
      { last, toJSON: () => ({ last }) },
      done({ last: { at: "1970-01-01T00:00:00.000Z", id: "1" } }),
    ],
    [
      "an object that writes itself as a list",
      type({ items: "string[]", owner: "string" }).or({
        items: { size: "number" },
      }),
      { items: { size: 1, toJSON: () => ["a"] }, owner: SECRET },
      MISFIT,
    ],
    [
      "a map",
      texts,
      { meta: new Map([["a", "b"]]), owner: SECRET },
      done({ meta: {} }),
    ],
    ["a set", texts, { meta: new Set(), owner: SECRET }, done({ meta: {} })],
    [
      "what only a class knows",
      type({ at: "string", owner: "string" }).or({
        kind: "'note'",
        at: "Date",
      }),
      new Note(),
      done({ at: "1970-01-01T00:00:00.000Z" }),
    ],
    [
      "a hole in a list",
      type({ all: "null[]", owner: "string" }).or({
        all: "(string | undefined)[]",
        "n?": "number",
      }),
      { all: hole, owner: SECRET },
      done({ all: [null] }),
    ],
  ])("%s", async (_, output, result, heard) => {
    expect(await hear(output, result)).toEqual(heard);
  });

  test("what only the other shape names does not get lost without a word, however deep", async () => {
    const { optional, string, object, looseObject, union, array } = v;
    const { tuple, looseTuple, record, unknown } = v;

    const brief = looseObject({ id: string() });

    const whole = looseObject({
      id: string(),
      title: string(),
      note: optional(string()),
    });

    const row = { id: "1", title: "Milk", note: undefined };

    const all: [v.GenericSchema, unknown][] = [
      [union([whole, brief]), row],
      [
        union([
          looseObject({ rows: array(whole), at: optional(string()) }),
          looseObject({ rows: array(brief) }),
        ]),
        { rows: [{ id: "1", title: "Milk" }], at: undefined },
      ],
      [
        union([
          looseObject({
            pair: tuple([string(), whole]),
            at: optional(string()),
          }),
          looseObject({ pair: tuple([string(), brief]) }),
        ]),
        { pair: ["a", { id: "1", title: "Milk" }], at: undefined },
      ],
      [
        union([
          looseObject({
            pair: tuple([string(), string()]),
            at: optional(string()),
          }),
          looseObject({ pair: looseTuple([string()]) }),
        ]),
        { pair: ["a", "b"], at: undefined },
      ],
      // Of the two in there, the one that names the title is not the true one.
      [
        union([
          object({ title: string(), note: optional(string()) }),
          union([
            object({ code: optional(string()) }),
            object({ title: v.null() }),
          ]),
        ]),
        { title: "Milk", note: undefined },
      ],
      [
        union([
          object({
            rows: array(object({ id: string(), title: string() })),
            next: optional(string()),
          }),
          object({
            rows: array(
              union([object({ title: v.number() }), object({ id: string() })]),
            ),
          }),
        ]),
        { rows: [{ id: "1", title: "Milk" }], next: undefined },
      ],
    ];

    // Whoever names more than the other one is true as well.
    for (const [schema, result] of all) {
      // `toEqual` takes a field that is `undefined` for one that is missing.
      expect(await hear(toStandardJsonSchema(schema), result)).toEqual(
        done(result),
      );
    }

    // Only the first one takes a title for one of its own, and says nothing about it.
    const vague = union([
      looseObject({ all: record(string(), unknown()), at: optional(string()) }),
      looseObject({ all: brief }),
    ]);

    expect(
      await hear(toStandardJsonSchema(vague), {
        all: { id: "1", title: "Milk" },
        at: undefined,
      }),
    ).toEqual(UNKNOWN_SHAPE);

    // Both name all that is there.
    expect(
      await hear(toStandardJsonSchema(union([whole, brief])), {
        id: "1",
        note: undefined,
      }),
    ).toEqual(done({ id: "1" }));
  });

  test("whoever writes more than it has, and whoever has more than it writes", async () => {
    class Row {
      id = "1";

      toJSON() {
        return { id: this.id, owner: SECRET };
      }
    }

    class Note {
      id = "1";
      owner = SECRET;

      get title(): string | undefined {
        return undefined;
      }
    }

    expect(
      await hear(
        type({ "+": "reject", id: "string" }).or({
          id: "string",
          owner: "string",
        }),
        new Row(),
      ),
    ).toEqual(done({ id: "1" }));
    expect(
      await hear(
        type({ id: "string", owner: "string", "title?": "string" }).or({
          id: "string",
          "size?": "number",
        }),
        new Note(),
      ),
    ).toEqual(done({ id: "1" }));
  });

  test("either one or the other, where a field that is never there tells them apart", async () => {
    const either = z.union([
      z.object({ a: z.string(), b: z.never().optional() }),
      z.object({ a: z.never().optional(), b: z.string() }),
    ]);

    expect(await hear(either, { b: "1" })).toEqual(done({ b: "1" }));
    expect(await hear(either, { a: "1", b: undefined })).toEqual(
      done({ a: "1" }),
    );
  });
});
