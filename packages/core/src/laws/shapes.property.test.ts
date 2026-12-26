import fc from "fast-check";
import { hear } from "src/agents/hear.fixture";
import { isRecord } from "src/internal/isRecord";
import { createEither, EITHERS } from "src/laws/shapes.fixture";
import type { Schema } from "src/types/Schema";
import { expect, test } from "vitest";

const { env } = process;

const LIVES = Number(env["DEED_LIVES"] ?? 500);
const SEED = env["DEED_SEED"] === undefined ? 7 : Number(env["DEED_SEED"]);

const toJson = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

const takes = (schema: Schema | undefined, value: unknown) => {
  const answer = schema?.["~standard"].validate(value);

  if (answer === undefined || answer instanceof Promise) {
    return false;
  }

  return answer.issues === undefined;
};

test(
  "an agent hears only what a true shape names, and the library says which are true",
  { timeout: 40_000 + LIVES * 20 },
  async () => {
    const counts = { heard: 0, kept: 0 };

    await fc.assert(
      fc.asyncProperty(EITHERS, async (plan) => {
        const { shapes, around, hasKind, value } = plan;
        const { whole, each } = createEither(plan);

        const { said, errors } = await hear(
          whole,
          around === "list" ? [value] : value,
        );

        const result = isRecord(said) && "result" in said ? said.result : null;
        const [one] = [result].flat();
        const json = toJson(value);

        // An agent gets JSON, so a date in it is a text, and may be the text of another shape.
        const named = shapes.flatMap((shape, index) => {
          if (!takes(each[index], value) && !takes(each[index], json)) {
            return [];
          }

          return ["id", "kind", ...shape.map(([name]) => name)];
        });

        if (!isRecord(json)) {
          throw new Error("Each value is an object.");
        }

        // Without a result the app hears why.
        if (!isRecord(one)) {
          counts.kept += 1;
          expect(errors.length).toBe(1);
          expect(hasKind, "a kind tells them apart").toBe(false);

          return;
        }

        counts.heard += 1;
        expect(errors).toEqual([]);

        for (const [name, field] of Object.entries(one)) {
          expect(named, `"${name}" is named`).toContain(name);
          expect(field).toEqual(json[name]);
        }

        if (hasKind) {
          const wanted = Object.keys(json).filter((name) =>
            named.includes(name),
          );

          expect(new Set(Object.keys(one))).toEqual(new Set(wanted));
        }
      }),
      { numRuns: LIVES, seed: SEED },
    );

    // Whoever says nothing never says too much, so it has to say something most of the time.
    expect(counts.heard).toBeGreaterThan(counts.kept * 3);

    if (env["DEED_LIVES"] !== undefined) {
      console.info(counts);
    }
  },
);
