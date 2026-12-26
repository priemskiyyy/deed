import fc from "fast-check";
import { createFits } from "src/agents/createFits";
import { readJson } from "src/agents/readJson";
import { tellSchema } from "src/agents/tellSchema";
import { CASES } from "src/laws/steps.fixture";
import type { Schema } from "src/types/Schema";
import { expect, test } from "vitest";

const { env } = process;

const LIVES = Number(env["DEED_LIVES"] ?? 2000);
const SEED = env["DEED_SEED"] === undefined ? 7 : Number(env["DEED_SEED"]);

/** An older version cannot build all of these, and writes some with a hole that Deed says out loud. The newest one can do them all. */
const attempt = <Value>(run: () => Value) => {
  try {
    return run();
  } catch (error) {
    if (env["DEED_OLDER"] === undefined) {
      throw error;
    }

    return undefined;
  }
};

/** What Deed says about a value that the library itself would know better. */
const look = (schema: Schema, value: unknown) => {
  const told = tellSchema(schema, "output");
  const found = readJson(value);

  if (!told.isTold || found === undefined) {
    return undefined;
  }

  const { surely, perhaps, loosely } = createFits(told.known);

  return {
    known: told.known,
    isSure: surely.fits(found, told.known.root),
    mayBe: [perhaps, loosely].every(({ fits }) => fits(found, told.known.root)),
  };
};

test.each(Object.entries(CASES))(
  "%s: what Deed proves is true, and what is true Deed never denies",
  { timeout: 40_000 + LIVES * 5 },
  async (_, { cases }) => {
    const counts = { taken: 0, proved: 0, refused: 0, untold: 0, missing: 0 };

    await fc.assert(
      fc.asyncProperty(cases, async ({ words, create, value }) => {
        const schema = attempt(create);

        if (schema === undefined) {
          counts.missing += 1;

          return;
        }

        const result = await schema["~standard"].validate(value);

        // What comes out of it is what somebody hears about later.
        const seen = result.issues === undefined ? result.value : value;
        const looked = attempt(() => look(schema, seen));

        if (looked === undefined) {
          counts.untold += 1;

          return;
        }

        const said = `${words}: ${JSON.stringify([value, looked.known])}`;

        if (looked.isSure) {
          const again = await schema["~standard"].validate(seen);

          expect(again.issues, said).toBeUndefined();
          expect(again, said).toHaveProperty("value", seen);
          counts.proved += 1;
        }

        if (result.issues === undefined) {
          expect(looked.mayBe, said).toBe(true);
          counts.taken += 1;
        } else {
          counts.refused += 1;
        }
      }),
      { numRuns: LIVES, seed: SEED },
    );

    // Whoever proves nothing is never wrong.
    expect(counts.proved * 4).toBeGreaterThan(counts.taken);
    expect(counts.taken * 4).toBeGreaterThan(LIVES - counts.missing);

    if (env["DEED_LIVES"] !== undefined) {
      console.info(counts);
    }
  },
);
