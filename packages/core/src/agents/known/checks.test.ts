import { toStandardJsonSchema } from "@valibot/to-json-schema";
import { createFits } from "src/agents/createFits";
import { readJson } from "src/agents/readJson";
import { tellSchema } from "src/agents/tellSchema";
import type { Schema } from "src/types/Schema";
import * as v from "valibot";
import { expect, test } from "vitest";
import { z } from "zod";

type Case = [name: string, schema: Schema, right: unknown, wrong: unknown];

const TEXTS = v.array(v.string());
const COUNTS = v.record(v.string(), v.number());

const look = (schema: Schema, value: unknown) => {
  const told = tellSchema(schema, "output");
  const found = readJson(value);

  if (!told.isTold || found === undefined) {
    throw new Error("Nobody can tell.");
  }

  const { surely, perhaps } = createFits(told.known);

  return {
    isProved: surely.fits(found, told.known.root),
    mayBe: perhaps.fits(found, told.known.root),
  };
};

test.each<Case>([
  ["a text with a least length", z.string().min(3), "abc", "ab"],
  ["a text with a most length", z.string().max(3), "abc", "abcd"],
  ["a text of one length", z.string().length(3), "abc", "ab"],
  ["a list with a least length", z.array(z.string()).min(2), ["a", "b"], ["a"]],
  ["a list with a most length", z.array(z.string()).max(1), ["a"], ["a", "b"]],
  ["a list of one length", z.array(z.string()).length(1), ["a"], []],
  ["a number from", z.number().gte(3), 3, 2],
  ["a number above", z.number().gt(3), 4, 3],
  ["a number up to", z.number().lte(3), 3, 4],
  ["a number below", z.number().lt(3), 2, 3],
  ["a number in steps", z.number().multipleOf(2).multipleOf(3), 6, 9],
  ["a whole number", z.int(), 3, 3.5],
])("for Zod: %s", (_, schema, right, wrong) => {
  expect(look(schema, right)).toEqual({ isProved: true, mayBe: true });
  expect(look(schema, wrong)).toEqual({ isProved: false, mayBe: false });
});

test.each<
  [name: string, schema: v.GenericSchema, right: unknown, wrong: unknown]
>([
  ["an empty text", v.pipe(v.string(), v.empty()), "", "a"],
  ["an empty list", v.pipe(TEXTS, v.empty()), [], ["a"]],
  ["a text that is not empty", v.pipe(v.string(), v.nonEmpty()), "a", ""],
  ["a list that is not empty", v.pipe(TEXTS, v.nonEmpty()), ["a"], []],
  ["a text with a least", v.pipe(v.string(), v.minLength(3)), "abc", "ab"],
  ["a list with a least", v.pipe(TEXTS, v.minLength(1)), ["a"], []],
  ["a text with a most", v.pipe(v.string(), v.maxLength(3)), "abc", "abcd"],
  ["a list with a most", v.pipe(TEXTS, v.maxLength(1)), ["a"], ["a", "b"]],
  ["a text of one length", v.pipe(v.string(), v.length(3)), "abc", "ab"],
  ["a list of one length", v.pipe(TEXTS, v.length(1)), ["a"], []],
  ["fields with a least", v.pipe(COUNTS, v.minEntries(1)), { a: 1 }, {}],
  ["fields with a most", v.pipe(COUNTS, v.maxEntries(0)), {}, { a: 1 }],
  ["so many fields", v.pipe(COUNTS, v.entries(1)), { a: 1 }, {}],
  ["a number from", v.pipe(v.number(), v.minValue(3)), 3, 2],
  ["a number above", v.pipe(v.number(), v.gtValue(3)), 4, 3],
  ["a number up to", v.pipe(v.number(), v.maxValue(3)), 3, 4],
  ["a number below", v.pipe(v.number(), v.ltValue(3)), 2, 3],
  ["a number in steps", v.pipe(v.number(), v.multipleOf(2)), 4, 3],
  ["a whole number", v.pipe(v.number(), v.integer()), 3, 3.5],
  ["one value", v.pipe(v.string(), v.value("a")), "a", "b"],
  ["some values", v.pipe(v.string(), v.values(["a", "b"])), "a", "c"],
])("for Valibot: %s", (_, schema, right, wrong) => {
  const written = toStandardJsonSchema(v.looseObject({ at: schema }));

  expect(look(written, { at: right })).toEqual({ isProved: true, mayBe: true });
  expect(look(written, { at: wrong })).toEqual({
    isProved: false,
    mayBe: false,
  });
});
