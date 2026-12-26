import { hear } from "src/agents/hear.fixture";
import { hideVendor } from "src/agents/hideVendor.fixture";
import { putAround } from "src/agents/putAround.fixture";
import type { Schema } from "src/types/Schema";
import { describe, expect, test } from "vitest";
import { z } from "zod";

const either = z.union([
  z.object({ role: z.string().min(3), email: z.string() }),
  z.object({ note: z.string().optional() }),
]);

/** The role is too short, so it is not the first one. */
const values = { role: "x", email: "SECRET" };

const row = z.looseObject({ id: z.string() }).describe("row");
const loose = z.looseObject({ a: z.string() });
const other = z.object({ a: z.string(), b: z.string() });

const code = z.union([
  z.looseObject({ code: z.string().startsWith("DE") }),
  z.object({ name: z.string().optional() }),
]);

const item = { item: { code: "SECRET" } };

describe("a library that nobody can ask gives nothing where a neighbour may have let something through", () => {
  test.each<[string, Schema, unknown]>([
    [
      "the row itself",
      row.and(either.describe("other")),
      { id: "1", ...values },
    ],
    [
      "a row with a name of its own",
      z.looseObject({ id: z.string() }).meta({ id: "UnaskedRow" }).and(either),
      { id: "1", ...values },
    ],
    [
      "a neighbour with shapes",
      z
        .looseObject({ id: z.string() })
        .and(
          z
            .union([
              z.object({ name: z.string() }),
              z.record(z.string().startsWith("x_"), z.string()),
            ])
            .describe("other"),
        ),
      { id: "1", name: "Ada", hash: "SECRET" },
    ],
    [
      "a field that both name",
      z
        .looseObject({ inside: z.looseObject({}) })
        .describe("row")
        .and(z.object({ inside: either }).describe("other")),
      { inside: values },
    ],
    [
      "a list that both name",
      z
        .looseObject({ all: z.array(z.looseObject({})) })
        .describe("row")
        .and(z.object({ all: z.array(either) }).describe("other")),
      { all: [values] },
    ],
    [
      "a field that only one names",
      row.and(z.object({ inside: either }).describe("other")),
      { id: "1", inside: values },
    ],
    [
      "a list that only one names",
      row.and(z.object({ all: z.array(either) }).describe("other")),
      { id: "1", all: [values] },
    ],
    [
      "a record that lets others through",
      z
        .looseRecord(z.enum(["id"]), z.string())
        .describe("record")
        .and(either.describe("other")),
      { id: "1", ...values },
    ],
    [
      "one that is deeper down",
      z.union([
        z.object({ c: loose.describe("one").and(other.describe("other")) }),
        z.looseObject({}),
      ]),
      { c: { a: "x", b: "y", hash: "SECRET" } },
    ],
    [
      "one whose neighbour is further up",
      z.union([
        z
          .looseObject({ c: loose })
          .describe("one")
          .and(z.object({ c: other }).describe("other")),
        z.looseObject({}),
      ]),
      { c: { a: "x", b: "y", hash: "SECRET" } },
    ],
    [
      "two that are written as one",
      z.looseObject({}).and(z.object({ item: code })),
      item,
    ],
    [
      "two that are written as one, beside a text",
      z
        .looseObject({})
        .and(z.object({ item: code }))
        .or(z.object({ item: z.string() })),
      item,
    ],
    [
      "two that are written as one, with shapes",
      z.looseObject({}).and(
        z.union([
          z.object({ item: z.object({ name: z.string().optional() }) }),
          z.object({
            item: z.looseObject({ code: z.string().startsWith("DE") }),
          }),
        ]),
      ),
      item,
    ],
  ])("%s", async (_, schema, value) => {
    const { said, errors } = await hear(hideVendor(schema), value);

    expect(said).toEqual({ status: "done" });
    expect(errors).toEqual([
      expect.stringContaining("Nobody knows which of its shapes it is"),
    ]);
  });
});

test("with something of the app around it, the app hears what to do", async () => {
  const either = putAround(
    z.union([
      z.looseObject({ id: z.string() }),
      z.looseObject({ title: z.string() }),
    ]),
  );

  const { said, errors } = await hear(either, { id: "1", title: "Milk" });

  expect(said).toEqual({ status: "done" });
  expect(errors).toEqual([
    "DeedError: Deed: a result does not fit its output. Nobody knows which of its shapes it is, because there is something around its schema. Give Deed the schema as its library made it.",
  ]);
});

test("a list with a name, that has to have something in it here", async () => {
  const tags = z.array(z.string()).meta({ id: "Tags" });
  const both = z.object({ all: tags, some: tags.min(1) });
  const result = { all: [], some: ["a"] };

  expect(await hear(hideVendor(both), result)).toEqual({
    said: { status: "done", result },
    errors: [],
  });
});
