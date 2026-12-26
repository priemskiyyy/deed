import { toStandardJsonSchema } from "@valibot/to-json-schema";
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

describe("a shape that ArkType refuses, and cannot write", () => {
  test.each([
    [
      "a list that ends in another way",
      type({ rows: ["...", "string[]", "number"], owner: "string" }).or({
        rows: "string[]",
        "note?": "string",
      }),
      { rows: ["a", "b"] },
    ],
    [
      "a list that starts and ends in another way",
      type({
        rows: ["string", "...", "number[]", "boolean"],
        owner: "string",
      }).or({ rows: "string[]", "note?": "string" }),
      { rows: ["a", "b", "c"] },
    ],
  ])("%s", async (_, either, row) => {
    // With the field that the other one names as well.
    for (const secret of [{ owner: "SECRET" }, { hash: "SECRET" }]) {
      expect(await hear(either, { ...row, ...secret })).toEqual({
        said: { status: "done", result: row },
        errors: [],
      });
    }
  });
});

describe("a shape that is true, and does not look so in JSON Schema", () => {
  const Any = z.looseObject({ code: z.string() });

  const createEither = (code: z.ZodType) =>
    z.union([z.object({ code, title: z.string() }), Any]);

  test.each([
    [
      "a text that is cut after it is measured",
      z.string().min(3).trim(),
      "ab ",
    ],
    [
      "a text that gets its capitals after it is checked",
      z
        .string()
        .regex(/^[a-z]+$/)
        .toUpperCase(),
      "abc",
    ],
  ])("%s", async (_, code, text) => {
    expect(
      await hear(createEither(code), { code: text, title: "Milk" }),
    ).toEqual(UNKNOWN_SHAPE);
  });

  test.each([
    [
      "a text that somebody checks with a function",
      z.string().refine((text) => text !== "SECRET"),
      "abc",
    ],
    [
      "a word that comes later, on another line",
      z.string().includes("b", { position: 1 }),
      "a\nb",
    ],
  ])("%s", async (_, code, text) => {
    const result = { code: text, title: "Milk" };

    expect(await hear(createEither(code), result)).toEqual({
      said: { status: "done", result },
      errors: [],
    });
  });

  const Short = z.string().min(3);

  const FILLED = {
    said: { status: "done", result: { code: "x", title: "Milk" } },
    errors: [],
  };

  test.each<
    [string, z.ZodType, code: string | undefined, heard: typeof UNKNOWN_SHAPE]
  >([
    // It takes the one that it has put there, and puts the same one there again.
    [
      "a text that Zod puts there for one that is wrong",
      Short.catch("x"),
      "a",
      FILLED,
    ],
    [
      "one that is wrong, and may be missing as well",
      Short.catch("x").optional(),
      "a",
      FILLED,
    ],
    // It is too short for whoever checks it, and nobody has checked it.
    [
      "a text that Zod puts there for one that is missing",
      Short.default("x"),
      undefined,
      UNKNOWN_SHAPE,
    ],
  ])("%s", async (_, code, text, heard) => {
    const either = z.union([
      z.strictObject({ code, title: z.string() }),
      z.looseObject({ code: z.string().optional() }),
    ]);

    expect(await hear(either, { code: text, title: "Milk" })).toEqual(heard);

    // Its type is right all the same.
    expect(
      await hear(
        z.union([z.object({ code }), z.object({ code: z.number() })]),
        {
          code: text,
        },
      ),
    ).toEqual({ said: { status: "done", result: { code: "x" } }, errors: [] });
  });

  test("a text that Valibot puts there for one that is wrong", async () => {
    const short = v.pipe(v.string(), v.minLength(3));

    for (const code of [
      v.fallback(short, "x"),
      v.pipe(v.fallback(short, "x"), v.maxLength(9)),
    ]) {
      const either = v.union([
        v.strictObject({ code, title: v.string() }),
        v.looseObject({ code: v.optional(v.string()) }),
      ]);

      expect(
        await hear(toStandardJsonSchema(either), { code: "a", title: "Milk" }),
      ).toEqual(FILLED);
    }
  });

  test.each<[string, Schema]>([
    [
      "a length that the app says is another one, for Zod",
      z.union([
        z.strictObject({
          code: z.string().meta({ minLength: 9 }),
          title: z.string(),
        }),
        z.looseObject({ code: z.string().optional() }),
      ]),
    ],
    [
      "a length that the app says is another one, for Valibot",
      toStandardJsonSchema(
        v.union([
          v.strictObject({
            code: v.pipe(v.string(), v.metadata({ minLength: 9 })),
            title: v.string(),
          }),
          v.looseObject({ code: v.optional(v.string()) }),
        ]),
      ),
    ],
  ])("%s", async (_, either) => {
    const result = { code: "a", title: "Milk" };

    expect(await hear(either, result)).toEqual({
      said: { status: "done", result },
      errors: [],
    });
  });

  test("a text that is too long for it stays too long", async () => {
    const short = createEither(z.string().max(3));

    expect(await hear(short, { code: "four", title: "SECRET" })).toEqual({
      said: { status: "done", result: { code: "four" } },
      errors: [],
    });
  });

  test("a number that is not 0, as ArkType writes it", async () => {
    const either = type({
      kind: "'item'",
      amount: "number != 0",
      title: "string",
    }).or({ kind: "string", "hint?": "string" });

    const result = { kind: "item", amount: 1, title: "Milk" };

    expect(await hear(either, result)).toEqual({
      said: { status: "done", result },
      errors: [],
    });
  });

  test("a row with a description, beside two shapes", async () => {
    const either = z.union([
      z.object({ type: z.literal("note"), title: z.string() }),
      z.looseObject({ type: z.string() }),
    ]);

    const row = { id: "1", type: "note", title: "Milk" };
    const Row = z.object({ id: z.string() });

    // Zod makes one object of `Row` and each shape, but not when it is described.
    for (const side of [Row, Row.describe("A row")]) {
      expect(await hear(side.and(either), row)).toEqual({
        said: { status: "done", result: row },
        errors: [],
      });
    }
  });

  test("a record of certain names, which lets others through", async () => {
    const either = z.union([
      z.looseObject({ b: z.boolean() }),
      z.looseRecord(z.enum(["a"]), z.string()),
    ]);

    expect(await hear(either, { a: "x", b: true, c: 1 })).toEqual({
      said: { status: "done", result: { a: "x", b: true } },
      errors: [],
    });
  });

  test("two of three, and only a flag makes one of them true", async () => {
    const either = z.union([
      z.looseObject({ id: z.string().regex(/^a/i), email: z.string() }),
      z.looseObject({ id: z.string().regex(/^A/i), title: z.string() }),
      z.looseObject({ id: z.string().regex(/^x/), owner: z.string() }),
    ]);

    const row = { id: "Another", title: "Milk", email: "ada@e.com" };

    expect(await hear(either, { ...row, owner: "SECRET" })).toEqual({
      said: { status: "done", result: row },
      errors: [],
    });
  });

  test("a field that a loose neighbour has let through, also deeper down", async () => {
    const loose = z.looseObject({ a: z.string() });

    const both = loose
      .describe("one")
      .and(z.object({ a: z.string(), b: z.string() }).describe("other"));

    const deeper = z
      .looseObject({ c: loose })
      .describe("one")
      .and(
        z
          .object({ c: z.object({ a: z.string(), b: z.string() }) })
          .describe("other"),
      );

    const row = { a: "x", b: "y", hash: "SECRET" };

    for (const shape of [z.object({ c: both }), deeper]) {
      expect(
        await hear(z.union([shape, z.looseObject({})]), { c: row }),
      ).toEqual({
        said: { status: "done", result: { c: { a: "x", b: "y" } } },
        errors: [],
      });
    }
  });
});
