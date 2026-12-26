import fc from "fast-check";
import { hear } from "src/agents/hear.fixture";
import { isRecord } from "src/internal/isRecord";
import { createPlan, PLANS } from "src/laws/changed.fixture";
import type { Schema } from "src/types/Schema";
import { expect, test } from "vitest";

const { env } = process;

const LIVES = Number(env["DEED_LIVES"] ?? 500);
const SEED = env["DEED_SEED"] === undefined ? 7 : Number(env["DEED_SEED"]);

const toJson = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

const takes = async (schema: Schema, value: unknown) => {
  const { issues } = await schema["~standard"].validate(value);

  return issues === undefined;
};

const countShapes = (schema: Schema) => {
  const { anyOf } = schema["~standard"].jsonSchema.output({
    target: "draft-2020-12",
  });

  if (Array.isArray(anyOf)) {
    return anyOf.length;
  }

  return 1;
};

const readField = (value: unknown, name: string) => {
  if (!isRecord(value)) {
    return undefined;
  }

  return value[name];
};

test(
  "whatever JSON makes of it, an agent hears only what a true shape names",
  { timeout: 40_000 + LIVES * 20 },
  async () => {
    const counts = { heard: 0, kept: 0 };

    await fc.assert(
      fc.asyncProperty(PLANS, async (plan) => {
        const { whole, inside, each, value } = createPlan(plan);

        const answer = await whole["~standard"].validate(value);

        fc.pre(answer.issues === undefined);

        const [takenBefore, takenAfter] = await Promise.all(
          [value, answer.value].map(async (one) =>
            Promise.all(each.map(async (schema) => takes(schema, one))),
          ),
        );

        const { said, errors } = plan.isInside
          ? await hear(inside, { row: value })
          : await hear(whole, value);

        const result = readField(said, "result");
        const row = plan.isInside ? readField(result, "row") : result;

        if (!isRecord(row)) {
          counts.kept += 1;
          expect(errors).toHaveLength(1);

          return;
        }

        counts.heard += 1;
        expect(errors).toEqual([]);

        const named = plan.shapes.map((shape) => shape.map(([name]) => name));
        const namedBefore = named.filter((_, index) => takenBefore?.[index]);
        const namedAfter = named.filter((_, index) => takenAfter?.[index]);

        // The library has seen the value before it was JSON, and Zod makes a new one, where a date is an empty object.
        expect([...namedBefore, ...namedAfter].flat()).toEqual(
          expect.arrayContaining(Object.keys(row)),
        );

        // And nothing gets lost without a word. ArkType leaves out a shape that another one takes as well, and what only that one names.
        const isLeftOut = countShapes(whole) < each.length;
        const names = Object.keys(toJson(answer.value) ?? {});

        for (const name of isLeftOut ? [] : names) {
          if (namedAfter.some((one) => one.includes(name))) {
            expect(row).toHaveProperty(name);
          }
        }
      }),
      { numRuns: LIVES, seed: SEED },
    );

    if (env["DEED_LIVES"] !== undefined) {
      console.info(counts);
    }

    expect(counts.heard).toBeGreaterThan(LIVES / 4);
  },
);
