import fc from "fast-check";
import { hear } from "src/agents/hear.fixture";
import { isRecord } from "src/internal/isRecord";
import { CHANGED_RECORDS } from "src/laws/names.fixture";
import { readValue } from "src/rules/readValue";
import { expect, test } from "vitest";

const { env } = process;

const LIVES = Number(env["DEED_LIVES"] ?? 500);
const SEED = env["DEED_SEED"] === undefined ? 7 : Number(env["DEED_SEED"]);

test(
  "a record gives only the names that are its own, whoever has put others there afterwards",
  { timeout: 40_000 + LIVES * 20 },
  async () => {
    await fc.assert(
      fc.asyncProperty(CHANGED_RECORDS, async ({ schema, value, named }) => {
        const read = readValue(schema, value);

        fc.pre(read.status === "right" && isRecord(read.value));

        const { all } = isRecord(read.value) ? read.value : {};

        const own = Object.fromEntries(
          Object.entries(isRecord(all) ? all : {}).filter(([name]) =>
            named.includes(name),
          ),
        );

        expect(await hear(schema, value)).toEqual({
          said: { status: "done", result: { all: own } },
          errors: [],
        });
      }),
      { numRuns: LIVES, seed: SEED },
    );
  },
);
