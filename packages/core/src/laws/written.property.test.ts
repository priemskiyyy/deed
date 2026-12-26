import { Ajv2020 } from "ajv/dist/2020";
import fc from "fast-check";
import { createFits } from "src/agents/createFits";
import { hear } from "src/agents/hear.fixture";
import { isDescribed } from "src/agents/isDescribed";
import { isRecord } from "src/internal/isRecord";
import { SHAPES, WRITTEN } from "src/laws/written.fixture";
import type { JsonSchema } from "src/types/agents/JsonSchema";
import type { Schema } from "src/types/Schema";
import { expect, test } from "vitest";

const { env } = process;

const LIVES = Number(env["DEED_LIVES"] ?? 500);
const SEED = env["DEED_SEED"] === undefined ? 7 : Number(env["DEED_SEED"]);

const ajv = new Ajv2020({ strict: false });

const takes = (schema: JsonSchema, value: unknown) =>
  ajv.compile(schema)(value);

/** Somebody's library, that does what JSON Schema says. */
const createSchema = (root: JsonSchema): Schema => ({
  "~standard": {
    version: 1,
    vendor: "somebody",
    validate: (value) => {
      if (takes(root, value)) {
        return { value };
      }

      return { issues: [{ message: "No" }] };
    },
    jsonSchema: { input: () => root, output: () => root },
  },
});

/** Whether one side of a shape says a word about the field of this name. */
const isNamedBy = (
  { properties, propertyNames = true, additionalProperties }: JsonSchema,
  name: string,
) =>
  (isRecord(properties) && Object.hasOwn(properties, name)) ||
  (isDescribed(additionalProperties) &&
    (propertyNames === true ||
      (isRecord(propertyNames) && takes(propertyNames, name))));

// Of a library that nobody knows there is only what it has written. So Ajv has the last word, which knows nothing of Deed.
test(
  "a proof is right for JSON Schema, and what is right there is never a certain no",
  { timeout: 40_000 + LIVES * 20 },
  () => {
    const counts = { proved: 0, right: 0, wrong: 0 };

    fc.assert(
      fc.property(WRITTEN, ({ root, values }) => {
        const isRight = ajv.compile(root);
        const { surely, perhaps, loosely } = createFits({ root });

        for (const json of values) {
          const found = { json, was: json };
          const words = `${JSON.stringify(json)} in ${JSON.stringify(root)}`;

          if (surely.fits(found, root)) {
            counts.proved += 1;
            expect(isRight(json), `proved: ${words}`).toBe(true);
          }

          if (!isRight(json)) {
            counts.wrong += 1;

            continue;
          }

          counts.right += 1;
          expect(perhaps.fits(found, root), `a no: ${words}`).toBe(true);
          expect(loosely.fits(found, root), `a no: ${words}`).toBe(true);
        }
      }),
      { numRuns: LIVES, seed: SEED },
    );

    // Whoever never proves anything is never wrong.
    expect(counts.proved).toBeGreaterThan(counts.right / 2);
    expect(counts.right).toBeGreaterThan(counts.wrong / 10);

    if (env["DEED_LIVES"] !== undefined) {
      console.info(counts);
    }
  },
);

test(
  "of two shapes an agent hears what a true one names, or the app hears why not",
  { timeout: 40_000 + LIVES * 20 },
  async () => {
    const counts = { heard: 0, nothing: 0 };

    await fc.assert(
      fc.asyncProperty(SHAPES, async ({ shapes, value }) => {
        const right = shapes.filter((allOf) => takes({ allOf }, value));

        fc.pre(right.length > 0);

        const named = Object.fromEntries(
          Object.entries(value).filter(([name]) =>
            right.flat().some((side) => isNamedBy(side, name)),
          ),
        );

        const root = { anyOf: shapes.map((allOf) => ({ allOf })) };
        const { said, errors } = await hear(createSchema(root), value);

        if (!isRecord(said) || !("result" in said)) {
          counts.nothing += 1;
          expect(errors).toHaveLength(1);

          return;
        }

        counts.heard += 1;
        expect(said["result"]).toEqual(named);
      }),
      { numRuns: LIVES, seed: SEED },
    );

    expect(counts.heard).toBeGreaterThan(counts.nothing);

    if (env["DEED_LIVES"] !== undefined) {
      console.info(counts);
    }
  },
);
