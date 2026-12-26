import fc from "fast-check";
import { hear } from "src/agents/hear.fixture";
import { CASES } from "src/laws/steps.fixture";
import type { Schema } from "src/types/Schema";
import { expect, test } from "vitest";

const { env } = process;

const LIVES = Number(env["DEED_LIVES"] ?? 1000);
const SEED = env["DEED_SEED"] === undefined ? 7 : Number(env["DEED_SEED"]);

/** ArkType cannot tell some shapes apart either, and says so where the type is made. An older version cannot build all of the others. */
const attempt = <Value>(run: () => Value) => {
  try {
    return run();
  } catch {
    return undefined;
  }
};

const read = async (schema: Schema, value: unknown) => {
  const result = await schema["~standard"].validate(value);

  return {
    isRight: result.issues === undefined,
    value: result.issues === undefined ? result.value : undefined,
  };
};

test.each(Object.entries(CASES))(
  "%s: a secret is heard only where the library takes the shape that names it, and is never lost without a word",
  { timeout: 40_000 + LIVES * 20 },
  async (_, { pairs }) => {
    const counts = {
      heard: 0,
      kept: 0,
      loud: 0,
      refused: 0,
      untold: 0,
      missing: 0,
    };

    await fc.assert(
      fc.asyncProperty(pairs, async ({ words, create, value, wholeValue }) => {
        const shapes = attempt(create);

        if (shapes === undefined) {
          counts.missing += 1;

          return;
        }

        const { naming, other, either, whole } = shapes;
        const kept = await read(either, value);

        if (!kept.isRight) {
          counts.refused += 1;

          return;
        }

        // Of a changed value, one shape may take what went in, and another one what came out.
        const [before, after] = [
          await read(naming, value),
          await read(naming, kept.value),
        ];

        const taken = await read(other, value);
        const { said, errors } = await hear(whole, wholeValue);

        // Valibot cannot write each of them. Then no agent gets to know the action at all, and the app hears why.
        if (said === undefined) {
          expect(errors, words).toHaveLength(1);
          counts.untold += 1;

          return;
        }

        const text = `${words}: ${JSON.stringify([value, said, errors])}`;

        if (JSON.stringify(said).includes("SECRET")) {
          expect(before.isRight || after.isRight, text).toBe(true);
          counts.heard += 1;

          return;
        }

        if (errors.length > 0) {
          counts.loud += 1;

          return;
        }

        expect(after.isRight, text).toBe(false);
        // The library had nobody else to take.
        expect(before.isRight && !taken.isRight, text).toBe(false);
        counts.kept += 1;
      }),
      { numRuns: LIVES, seed: SEED },
    );

    // Whoever is always loud neither tells nor loses anything.
    expect(counts.heard).toBeGreaterThan(counts.loud);
    expect(counts.kept).toBeGreaterThan(LIVES / 50);

    if (env["DEED_LIVES"] !== undefined) {
      console.info(counts);
    }
  },
);
