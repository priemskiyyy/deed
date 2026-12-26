import { tellAnswer } from "src/agents/tellAnswer";
import { tellSchema } from "src/agents/tellSchema";
import { expect, test } from "vitest";
import { z } from "zod";

const readResult = (schema: Parameters<typeof tellAnswer>[0]) =>
  tellAnswer(schema)["properties"];

test("what refers to itself still does", () => {
  const tree = z.object({
    id: z.string(),
    get children() {
      return z.array(tree);
    },
  });

  const told = tellSchema(tree, "output");

  if (!told.isTold) {
    throw told.error;
  }

  expect(readResult(told.schema)).toMatchObject({
    result: {
      properties: { children: { items: { $ref: "#/properties/result" } } },
    },
  });
});

test("what is defined once moves up, with whatever is in it", () => {
  expect(
    tellAnswer({
      type: "object",
      properties: { note: { $ref: "#/$defs/note" } },
      $defs: { note: { type: "object", properties: { up: { $ref: "#" } } } },
    }),
  ).toEqual({
    type: "object",
    properties: {
      status: { type: "string" },
      result: {
        type: "object",
        properties: { note: { $ref: "#/$defs/note" } },
      },
      why: { type: "string" },
    },
    required: ["status"],
    $defs: {
      note: {
        type: "object",
        properties: { up: { $ref: "#/properties/result" } },
      },
    },
  });
});

test("a value that looks like a reference is a value", () => {
  const schema = {
    properties: {
      enum: { $ref: "#" },
      link: {
        description: "#1 of its kind",
        const: { $ref: "#" },
        default: { $ref: "#" },
        enum: [{ $ref: "#" }],
        examples: [{ $ref: "#" }],
      },
      other: { $ref: "https://example.com/note" },
      up: { anyOf: [{ $ref: "#" }, { type: "null" }] },
    },
  };

  expect(readResult(schema)).toMatchObject({
    result: {
      properties: {
        ...schema.properties,
        enum: { $ref: "#/properties/result" },
        up: { anyOf: [{ $ref: "#/properties/result" }, { type: "null" }] },
      },
    },
  });
});
