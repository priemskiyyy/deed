import { toStandardJsonSchema } from "@valibot/to-json-schema";
import fc from "fast-check";
import type { Schema } from "src/types/Schema";
import * as v from "valibot";
import { z } from "zod";

/** Zod reads a number out of a name, and asks about that one. */
const NUMBER = "1";

const NAMES = ["a", "b", "cc", NUMBER];

/** How a record says which names are its own. */
type Kind = "check" | "flag" | "list" | "number" | "one of";

/** What happens to all of it once its names were checked. */
type Change = "a default" | "a function" | "a mistake" | "nothing";

type Fields = { [name: string]: string };

type Plan = {
  library: "valibot" | "zod";
  kind: Kind;
  names: string[];
  isLoose: boolean;
  change: Change;
  /** The names of an object beside it. */
  beside: string[] | null;
  given: Fields;
  added: Fields;
};

const createExpression = (names: string[]) =>
  new RegExp(`^(?:${names.join("|")})$`);

/** Without its flag it is right about none of them. */
const createLoudExpression = (names: string[]) =>
  new RegExp(createExpression(names).source.toUpperCase(), "i");

const readName = (name: string) => {
  if (name === NUMBER) {
    return Number(name);
  }

  return name;
};

/** Not all of them have to be there. */
const createZodRecord = ({ kind, names, isLoose }: Plan) => {
  const text = z.string();

  const key = {
    check: () => text.refine((name) => names.includes(name)),
    flag: () => text.regex(createLoudExpression(names)),
    list: () => text.regex(createExpression(names)),
    number: () => z.literal(names.map(readName)),
    "one of": () => z.union(names.map((name) => z.literal(readName(name)))),
  }[kind]();

  if (isLoose) {
    return z.looseRecord(key, text.optional());
  }

  return z.partialRecord(key, text);
};

const createInZod = (plan: Plan): z.ZodType => {
  const { beside, change, added } = plan;
  const record = createZodRecord(plan);

  const both =
    beside === null
      ? record
      : record.and(
          z.looseObject(
            Object.fromEntries(
              beside.map((name) => [name, z.string().optional()]),
            ),
          ),
        );

  return {
    "a default": () => both.default(added),
    "a function": () => both.overwrite((all) => ({ ...all, ...added })),
    "a mistake": () => both.catch(added),
    nothing: () => both,
  }[change]();
};

/** Its records take no other name, and it joins only what is the same. */
const createInValibot = ({ names, change, added }: Plan) => {
  const record = v.record(
    v.pipe(v.string(), v.regex(createExpression(names))),
    v.string(),
  );

  return {
    "a default": () => v.optional(record, added),
    "a function": () => v.fallback(record, added),
    "a mistake": () => v.fallback(record, added),
    nothing: () => record,
  }[change]();
};

/** In a field, where a default can be for something that is missing. */
const createSchema = (plan: Plan): Schema => {
  const { library, beside, isLoose } = plan;

  if (library === "valibot" && beside === null && !isLoose) {
    return toStandardJsonSchema(v.object({ all: createInValibot(plan) }));
  }

  return z.object({ all: createInZod(plan) });
};

const createFields = (minLength: number) =>
  fc
    .subarray(NAMES, { minLength })
    .map((names): Fields =>
      Object.fromEntries(names.map((name) => [name, name])),
    );

/** A record that somebody fills or changes after it has asked about its names. */
export const CHANGED_RECORDS = fc
  .record({
    plan: fc.record<Plan>({
      library: fc.constantFrom("valibot", "zod"),
      kind: fc.constantFrom<Kind>("check", "flag", "list", "number", "one of"),
      names: fc.subarray(NAMES, { minLength: 1, maxLength: 3 }),
      isLoose: fc.boolean(),
      change: fc.constantFrom<Change>(
        "a default",
        "a function",
        "a mistake",
        "nothing",
      ),
      beside: fc.option(fc.subarray(NAMES, { minLength: 1, maxLength: 2 })),
      given: createFields(0),
      added: createFields(1),
    }),
    isWrong: fc.boolean(),
  })
  .map(({ plan, isWrong }) => {
    const { change, given, names, beside } = plan;

    const all = {
      "a default": undefined,
      "a function": given,
      "a mistake": 1,
      nothing: given,
    }[change];

    return {
      schema: createSchema(plan),
      value: { all: isWrong ? all : given },
      named: [...names, ...(beside ?? [])],
      [fc.toStringMethod]: () => JSON.stringify({ plan, isWrong }),
    };
  });
