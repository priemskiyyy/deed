import fc from "fast-check";
import { hear } from "src/agents/hear.fixture";
import { isRecord } from "src/internal/isRecord";
import { RECORDS } from "src/laws/records.fixture";
import type { Schema } from "src/types/Schema";
import { expect, test } from "vitest";

const { env } = process;

const LIVES = Number(env["DEED_LIVES"] ?? 500);
const SEED = env["DEED_SEED"] === undefined ? 7 : Number(env["DEED_SEED"]);

const takes = async (schema: Schema, value: unknown) => {
  const { issues } = await schema["~standard"].validate(value);

  return issues === undefined;
};

test(
  "a record gives only the names that it takes, whatever stands beside it",
  { timeout: 40_000 + LIVES * 20 },
  async () => {
    const counts = { heard: 0, kept: 0 };

    await fc.assert(
      fc.asyncProperty(
        RECORDS,
        async ({ sides, isTogether, isOffered, library, value, create }) => {
          const { schema, shapes } = create();

          // A closed side or a list of names may refuse it.
          fc.pre(await takes(schema, value));

          const names = new Set<string>();

          for (const shape of shapes) {
            if (await takes(shape.schema, value)) {
              shape.names.forEach((name) => names.add(name));
            }
          }

          const allowed = Object.fromEntries(
            Object.entries(value).filter(([name]) => names.has(name)),
          );

          const { said, errors } = await hear(schema, value);
          const result = isRecord(said) && "result" in said && said.result;
          const isOne = isTogether && (library === "arktype" || !isOffered);

          // Either the app hears why there is nothing, or nobody says more than a true shape names.
          if (!isRecord(result)) {
            counts.kept += 1;
            expect(errors).toHaveLength(1);
            // One alone is clear, unless only a function knows the names.
            expect(!isOne || sides.some(({ kind }) => kind === "check")).toBe(
              true,
            );

            return;
          }

          counts.heard += 1;
          expect(allowed).toMatchObject(result);

          if (isOne) {
            expect(result).toEqual(allowed);
          }
        },
      ),
      { numRuns: LIVES, seed: SEED },
    );

    expect(counts.heard).toBeGreaterThan(counts.kept);

    if (env["DEED_LIVES"] !== undefined) {
      console.info(counts);
    }
  },
);
