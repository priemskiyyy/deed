import { toStandardJsonSchema } from "@valibot/to-json-schema";
import { hear } from "src/agents/hear.fixture";
import { putAround } from "src/agents/putAround.fixture";
import type { Schema } from "src/types/Schema";
import * as v from "valibot";
import { describe, expect, test } from "vitest";
import { z } from "zod";

const text = z.string();
const row = z.looseObject({ a: text });
const own = text.regex(/^x_/);
const told = { a: "1", owner: "SECRET" };

/** Two letters for Zod, and four for Valibot. */
const WAVES = String.fromCodePoint(0x1f44b).repeat(2);

const tellDone = (result: unknown) => ({
  said: { status: "done", result },
  errors: [],
});

const UNCLEAR = {
  said: { status: "done" },
  errors: [expect.stringContaining("Nobody knows which of its shapes it is.")],
};

const addOwner = (all: object) => ({ ...all, owner: "SECRET" });

/** What an `enum` of TypeScript is when it runs. */
const LEVELS: { [name: string]: number | string } = {
  Low: 1,
  High: 2,
  1: "Low",
  2: "High",
};

describe("a record of Zod whose names are numbers", () => {
  test.each<[string, Schema, value: object, heard: object]>([
    [
      "from a list",
      z.record(z.literal([1, 2]), row),
      { 1: told, 2: told },
      { 1: { a: "1" }, 2: { a: "1" } },
    ],
    [
      "from an enum of TypeScript",
      z.record(z.enum(LEVELS), row),
      { 1: told, 2: told },
      { 1: { a: "1" }, 2: { a: "1" } },
    ],
    [
      "and some may be missing",
      z.partialRecord(z.enum(LEVELS), row),
      { 1: told },
      { 1: { a: "1" } },
    ],
    [
      "and others are let through",
      z.looseRecord(z.literal([1, 2]), row),
      { 1: told, 2: told, 3: told, "1.0": told },
      { 1: { a: "1" }, 2: { a: "1" } },
    ],
    [
      "beside texts",
      z.record(z.literal(["a", 1]), row),
      { a: told, 1: told },
      { a: { a: "1" }, 1: { a: "1" } },
    ],
    [
      "beside an object",
      z.object({ id: text }).and(z.record(z.literal([1, 2]), row)),
      { id: "1", 1: told, 2: told },
      { id: "1", 1: { a: "1" }, 2: { a: "1" } },
    ],
    [
      "any at all, and others are let through",
      z.looseRecord(z.number(), row),
      { 1: told, x: told },
      { 1: { a: "1" } },
    ],
    [
      "beside an object that lets others through",
      z.record(z.number(), text).and(z.looseObject({ id: text })),
      { id: "1", 2: "a", owner: "SECRET" },
      { id: "1", 2: "a" },
    ],
    [
      "or a text of two",
      z
        .object({ id: text })
        .and(z.record(z.union([z.literal("x"), z.literal("y")]), text)),
      { id: "1", x: "1", y: "2" },
      { id: "1", x: "1", y: "2" },
    ],
  ])("%s", async (_, schema, value, heard) => {
    expect(await hear(schema, value)).toEqual(tellDone(heard));
  });

  test("and nobody knows whether it is another shape, because both cut a text", async () => {
    const codes = z.record(
      z.literal([1, 2]),
      z.looseObject({ code: text.min(4).trim() }),
    );

    const other = z.looseObject({
      1: z.looseObject({ code: text, owner: text.min(10).trim() }),
    });

    expect(
      await hear(z.union([codes, other]), {
        1: { code: "abc ", owner: "SECRET" },
        2: { code: "abcd" },
      }),
    ).toEqual(UNCLEAR);
  });

  test("a number that is another one afterwards", async () => {
    const level = z.number().overwrite((one) => one + 1);

    for (const moved of [z.record(level, row), z.looseRecord(level, row)]) {
      expect(await hear(moved, { 1: told })).toEqual(
        tellDone({ 2: { a: "1" } }),
      );
    }
  });
});

describe("a loose record lets other names through, and they are not its own", () => {
  test("where it cuts its names, so nobody knows which were let through", async () => {
    const cut = z.looseRecord(text.min(4).trim(), text);

    // "ab" may be what is left of "ab  ", and here it is not.
    expect(await hear(cut, { ab: "SECRET", abcd: "1" })).toEqual(UNCLEAR);
    expect(await hear(cut, { abcd: "1" })).toEqual(tellDone({ abcd: "1" }));
  });

  test("and a name of somebody else does not make another shape of it", async () => {
    const loose = z.looseRecord(own, text.min(4).trim());

    const other = z.looseObject({
      x_1: text,
      owner: text,
      id: text.min(10).trim(),
    });

    expect(
      await hear(z.union([loose, other]), {
        x_1: "abc ",
        owner: "SECRET",
        id: "1",
      }),
    ).toEqual(UNCLEAR);
  });
});

describe("a name that a record would refuse, and somebody has put there after it was asked", () => {
  test.each<[string, Schema, value: object, heard: object]>([
    [
      "by a function of Zod",
      z.record(own, text).overwrite(addOwner),
      { x_1: "1" },
      { x_1: "1" },
    ],
    [
      "by a function of whoever stands beside it",
      z.record(own, text).and(z.looseObject({}).overwrite(addOwner)),
      { x_1: "1" },
      { x_1: "1" },
    ],
    [
      "by a default",
      z.object({ all: z.record(own, text).default({ owner: "SECRET" }) }),
      {},
      { all: {} },
    ],
    [
      "by a `catch`",
      z.object({ all: z.record(own, text).catch({ owner: "SECRET" }) }),
      { all: 1 },
      { all: {} },
    ],
    [
      "by a `fallback` of Valibot",
      toStandardJsonSchema(
        v.object({
          all: v.fallback(
            v.record(v.pipe(v.string(), v.regex(/^x_/)), v.string()),
            { owner: "SECRET" },
          ),
        }),
      ),
      { all: 1 },
      { all: {} },
    ],
  ])("%s", async (_, schema, value, heard) => {
    expect(await hear(schema, value)).toEqual(tellDone(heard));
  });

  test("and the names change as well, so nobody knows", async () => {
    const loud = z.record(text.trim().regex(/^x_/), text).overwrite(addOwner);

    expect(JSON.stringify(await hear(loud, { x_1: "1" }))).not.toContain(
      "SECRET",
    );
  });

  test("and it may still be that shape", async () => {
    const filled = z.object({
      all: z.record(own, text).default({ owner: "me" }),
      id: text,
    });

    const other = z.looseObject({
      all: z.looseObject({ owner: text }),
      id: text.min(10).trim(),
    });

    expect(await hear(z.union([filled, other]), { id: "1" })).toEqual(UNCLEAR);
  });

  test.each<[string, Schema, value: object, heard: object]>([
    [
      "a loose record with a default",
      z.object({ all: z.looseRecord(own, text).default({}) }),
      { all: { x_1: "1", y: "SECRET" } },
      { all: { x_1: "1" } },
    ],
    [
      "a loose record with a `catch`",
      z.object({ all: z.looseRecord(own, text).catch({}) }),
      { all: { x_1: "1", y: "SECRET" } },
      { all: { x_1: "1" } },
    ],
    [
      "a record beside an object, both with a default",
      z.object({
        all: z
          .looseObject({ id: text })
          .and(z.record(own, text))
          .default({ id: "0" }),
      }),
      { all: { id: "1", x_1: "1" } },
      { all: { id: "1", x_1: "1" } },
    ],
  ])("%s says what is in it", async (_, schema, value, heard) => {
    expect(await hear(schema, value)).toEqual(tellDone(heard));
  });
});

describe("with something of the app around it, nobody knows whether a record is loose", () => {
  test.each<[string, Schema, value: object]>([
    [
      "names of a format",
      z.looseRecord(z.jwt(), row),
      { secret: { a: "SECRET" } },
    ],
    [
      "names of a length",
      z.looseRecord(text.min(3), row),
      { [WAVES]: { a: "SECRET" } },
    ],
    [
      "a whole number that was halved",
      z.union([
        z.looseObject({ n: z.int().overwrite((n) => n / 2), a: text }),
        z.looseObject({ n: z.number(), owner: text.min(10).trim() }),
      ]),
      { n: 1, a: "x", owner: "SECRET" },
    ],
  ])("%s", async (_, schema, value) => {
    const { said, errors } = await hear(putAround(schema), value);

    expect(JSON.stringify(said)).not.toContain("SECRET");
    expect(errors).toEqual([
      expect.stringContaining("there is something around its schema"),
    ]);
  });

  test.each<[string, Schema, value: object]>([
    ["names of any kind", z.record(text, text), { a: "1", "b c": "2" }],
    ["names of a length", z.record(text.min(2), text), { ab: "1" }],
    [
      "names from a list",
      z.record(z.enum(["a", "b"]), text),
      { a: "1", b: "2" },
    ],
    [
      "names that are numbers",
      z.record(z.literal([1, 2]), text),
      { 1: "1", 2: "2" },
    ],
    [
      "names with an expression",
      z.record(z.uuid(), text),
      { "123e4567-e89b-42d3-a456-426614174000": "1" },
    ],
  ])("%s say enough", async (_, schema, value) => {
    expect(await hear(putAround(schema), value)).toEqual(tellDone(value));
  });
});
