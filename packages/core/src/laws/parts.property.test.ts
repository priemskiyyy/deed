import { toStandardJsonSchema } from "@valibot/to-json-schema";
import { type } from "arktype";
import type { Type } from "arktype";
import fc from "fast-check";
import { hear } from "src/agents/hear.fixture";
import { hideVendor } from "src/agents/hideVendor.fixture";
import { putAround } from "src/agents/putAround.fixture";
import { isRecord } from "src/internal/isRecord";
import { join } from "src/laws/join.fixture";
import { DOUBTS, PARTS } from "src/laws/parts.fixture";
import type { Part } from "src/laws/parts.fixture";
import * as v from "valibot";
import { expect, test } from "vitest";

const { env } = process;

const LIVES = Number(env["DEED_LIVES"] ?? 500);
const SEED = env["DEED_SEED"] === undefined ? 7 : Number(env["DEED_SEED"]);

/** Whether the first one says nothing that is not in the other one. */
const isWithin = (heard: unknown, most: unknown): boolean => {
  if (!isRecord(heard) || !isRecord(most)) {
    return Object.is(heard, most);
  }

  return Object.entries(heard).every(
    ([name, field]) => Object.hasOwn(most, name) && isWithin(field, most[name]),
  );
};

const hasDoubt = (value: unknown): boolean => {
  if (!isRecord(value)) {
    return DOUBTS.includes(value);
  }

  return Array.isArray(value) || Object.values(value).some(hasDoubt);
};

/** The `words` of what Zod checks with more than it writes. */
const CHECKED = ["not n_1", "by check", "account", "bytes"];

const readZod = ({ zod }: Part, value: unknown) => {
  const { success, data } = zod.safeParse(value);

  return { isRight: success, value: data };
};

const made = new WeakMap<Part, Type | null>();

/** `null` where ArkType says that nothing can be that. */
const makeArkType = (part: Part) => {
  const known = made.get(part);

  if (known !== undefined) {
    return known;
  }

  try {
    const schema = part.arktype();

    made.set(part, schema);

    return schema;
  } catch {
    made.set(part, null);

    return null;
  }
};

const readArkType = (part: Part, value: unknown) => {
  const data: unknown = makeArkType(part)?.(value);

  return { isRight: !(data instanceof type.errors), value: data };
};

/** Of two shapes that say the same, ArkType makes one, with the names of only one of them. */
const isOneShape = ({ words }: Part) =>
  !words.includes("either(") && !words.includes("one(");

/** Whether a library writes which names are those of a record. */
const isNamed = ({ words }: Part, unwritten: string[]) =>
  !unwritten.some((word) => words.includes(word));

/** ArkType keeps every type that it ever made, so a long run takes another seed instead of more lives. */
const ARK_LIVES = Math.min(LIVES, 1500);

const LIBRARIES = {
  zod: {
    lives: LIVES,
    read: readZod,
    toSchema: ({ zod }: Part) => zod,
    isAsked: () => true,
    isWritten: () => true,
    // Of a `refine` it says only that there is one, so beside another shape nobody knows which it is.
    isClear: (value: unknown, { words }: Part) =>
      !hasDoubt(value) && !CHECKED.some((word) => words.includes(word)),
    unclear: 1 / 2,
  },
  valibot: {
    lives: LIVES,
    read: ({ valibot }: Part, value: unknown) => {
      const { success, output } = v.safeParse(valibot, value);

      return { isRight: success, value: output };
    },
    toSchema: ({ valibot }: Part) => toStandardJsonSchema(valibot),
    isAsked: () => true,
    isWritten: () => true,
    // It takes a list for an object where no field has to be there. So nobody knows whether that shape is true.
    isClear: (value: unknown) => !hasDoubt(value),
    unclear: 1 / 10,
  },
  arktype: {
    lives: ARK_LIVES,
    read: readArkType,
    toSchema: (part: Part) => makeArkType(part) ?? type("never"),
    isAsked: (part: Part) => makeArkType(part) !== null,
    isWritten: isOneShape,
    isClear: () => false,
    unclear: 1 / 2,
  },
  "an ArkType that nobody can ask": {
    lives: ARK_LIVES,
    read: readArkType,
    toSchema: (part: Part) => putAround(makeArkType(part) ?? type("never")),
    // It leaves out a record when it has no words for the names, and says nothing about that.
    isAsked: (part: Part) =>
      isNamed(part, ["by check", "by flag", "by length"]) &&
      makeArkType(part) !== null,
    isWritten: isOneShape,
    isClear: () => false,
    unclear: 2,
  },
  "an ArkType with something around it that passes everything on": {
    lives: ARK_LIVES,
    read: readArkType,
    toSchema: (part: Part) => {
      const { "~standard": standard } = makeArkType(part) ?? type("never");

      return { "~standard": standard };
    },
    isAsked: (part: Part) => makeArkType(part) !== null,
    isWritten: isOneShape,
    isClear: () => false,
    unclear: 2,
  },
  "a library that nobody knows": {
    lives: LIVES,
    read: readZod,
    toSchema: ({ zod }: Part) => hideVendor(zod),
    // What is not written nobody knows, so a shape counts as true that the library has refused.
    isAsked: ({ words }: Part) =>
      ![...CHECKED, "by flag", "N_ or n_"].some((word) => words.includes(word)),
    // Zod writes a loose record like a strict one. Whoever only reads that may take another shape for proved.
    isWritten: ({ words }: Part) => !words.includes("record("),
    isClear: () => false,
    unclear: 1,
  },
  "a library that nobody can ask": {
    lives: LIVES,
    read: readZod,
    toSchema: ({ zod }: Part) => putAround(zod),
    // Zod writes a loose record like a strict one, and a function not at all. So it writes that every name is one of its own.
    isAsked: (part: Part) => isNamed(part, ["loosely by check"]),
    isWritten: () => true,
    isClear: () => false,
    unclear: 2,
  },
};

test.each(Object.entries(LIBRARIES))(
  "%s: whatever is in whatever, an agent hears only what is named",
  { timeout: 40_000 + LIVES * 40 },
  async (_, library) => {
    const { lives, read, toSchema, isAsked, isWritten, isClear, unclear } =
      library;

    const counts = { all: 0, nothing: 0, refused: 0 };

    await fc.assert(
      fc.asyncProperty(PARTS, async ({ part, value }) => {
        fc.pre(isAsked(part));

        // Where it has stripped something, a shape may be true that was none before.
        const { isRight, value: kept } = read(part, value);

        if (!isRight) {
          counts.refused += 1;

          return;
        }

        const { said, errors } = await hear(toSchema(part), value);

        const takes = (one: Part, inside: unknown) => read(one, inside).isRight;

        const least = part.tell(value, { takes, which: "first" }, value);

        const all = part.tell(
          kept,
          {
            // Of what is left, two shapes may be true where only one may be, and then the schema refuses it.
            takes: (one, inside, was) => takes(one, inside) || takes(one, was),
            which: "every",
          },
          value,
        );

        const most = join(all, least);

        // Without a result the app hears why.
        if (!isRecord(said) || !("result" in said)) {
          counts.nothing += 1;
          expect(errors).toHaveLength(1);
          expect(
            isClear(value, part),
            `${part.words}: ${JSON.stringify(value)}, ${errors.join()}`,
          ).toBe(false);

          return;
        }

        const { result } = said;

        expect(errors).toEqual([]);

        // Nothing gets lost without a word.
        if (isWritten(part) && !isWithin(least, result)) {
          expect(result, part.words).toEqual(least);
        }

        if (!isWithin(result, most)) {
          expect(result, part.words).toEqual(most);
        }

        counts.all += 1;
      }),
      { numRuns: lives, seed: SEED },
    );

    // Whoever says nothing never says too much, so a run that hears nothing most of the time would prove nothing.
    expect(counts.nothing).toBeLessThanOrEqual(counts.all * unclear);

    if (env["DEED_LIVES"] !== undefined) {
      console.info(counts);
    }
  },
);
