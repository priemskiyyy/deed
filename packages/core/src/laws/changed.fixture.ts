import { toStandardJsonSchema } from "@valibot/to-json-schema";
import { type } from "arktype";
import type { Type } from "arktype";
import fc from "fast-check";
import type { Schema } from "src/types/Schema";
import * as v from "valibot";
import { z } from "zod";

/** JSON writes what it has, and not what it can be asked for. */
class Note {
  x = "x";
  #y = "y";

  get y() {
    return this.#y;
  }
}

const writeAs = (value: object, json: unknown) =>
  Object.assign(value, { toJSON: () => json });

const createHole = () => {
  const list: string[] = [];

  list.length = 1;

  return list;
};

/** What JSON makes something else of, beside what it leaves alone. */
const VALUES: { [name: string]: () => unknown } = {
  "a date": () => new Date(0),
  "a function": () => () => 1,
  "a hole": createHole,
  "a list": () => ["x"],
  "a list of dates": () => [new Date(0)],
  "a list that writes a text": () => writeAs(["x"], "x"),
  "a map": () => new Map([["x", "x"]]),
  "a note": () => new Note(),
  "a number": () => 1,
  "a row": () => ({ x: "x" }),
  "a row and nothing": () => ({ x: "x", y: undefined }),
  "a row of dates": () => ({ x: new Date(0) }),
  "a row that writes a list": () => writeAs({ x: 1 }, ["x"]),
  "a row that writes nothing": () => writeAs({ x: 1 }, {}),
  "a row that writes more": () => writeAs({ x: 1 }, { x: "x", y: "y" }),
  "a set": () => new Set(["x"]),
  "a text": () => "x",
  "no number": () => NaN,
  nothing: () => undefined,
  null: () => null,
};

/** One field, in the words of each library. */
type Field = {
  zod: z.ZodType;
  valibot: v.GenericSchema;
  arktype: string | object;
};

const FIELDS: { [name: string]: Field } = {
  // Zod and Valibot write no date. All three write nothing about these.
  anything: { zod: z.unknown(), valibot: v.unknown(), arktype: "Date" },
  "anything or nothing": {
    zod: z.unknown().nullable(),
    valibot: v.nullable(v.unknown()),
    arktype: "Date | null",
  },
  list: {
    zod: z.array(z.string()),
    valibot: v.array(v.string()),
    arktype: "string[]",
  },
  "list of nothing": {
    zod: z.array(z.null()),
    valibot: v.array(v.null()),
    arktype: "null[]",
  },
  nothing: { zod: z.null(), valibot: v.null(), arktype: "null" },
  number: { zod: z.number(), valibot: v.number(), arktype: "number" },
  record: {
    zod: z.record(z.string(), z.string()),
    valibot: v.record(v.string(), v.string()),
    arktype: { "[string]": "string" },
  },
  row: {
    zod: z.looseObject({ x: z.string(), y: z.string().optional() }),
    valibot: v.looseObject({ x: v.string(), y: v.optional(v.string()) }),
    arktype: { x: "string", "y?": "string" },
  },
  "row of numbers": {
    zod: z.looseObject({ x: z.number() }),
    valibot: v.looseObject({ x: v.number() }),
    arktype: { x: "number" },
  },
  "row that may be empty": {
    zod: z.looseObject({ x: z.string().optional() }),
    valibot: v.looseObject({ x: v.optional(v.string()) }),
    arktype: { "x?": "string" },
  },
  text: { zod: z.string(), valibot: v.string(), arktype: "string" },
};

type Shape = [name: string, field: string, isOptional: boolean][];

const readField = (name: string) => {
  const field = FIELDS[name];

  if (field === undefined) {
    throw new Error(`There is no field "${name}".`);
  }

  return field;
};

/** All shapes in one, in a field of something else, and each alone. */
type Either = { whole: Schema; inside: Schema; each: Schema[] };

const LIBRARIES: { [name: string]: (shapes: Shape[]) => Either } = {
  zod: (shapes) => {
    const each = shapes.map((shape) =>
      z.looseObject(
        Object.fromEntries(
          shape.map(([name, field, isOptional]) => {
            const { zod } = readField(field);

            return [name, isOptional ? zod.optional() : zod];
          }),
        ),
      ),
    );

    const whole = z.union(each);

    return { whole, inside: z.object({ row: whole }), each };
  },
  valibot: (shapes) => {
    const each = shapes.map((shape) => {
      const fields: { [name: string]: v.GenericSchema } = Object.fromEntries(
        shape.map(([name, field, isOptional]) => {
          const { valibot } = readField(field);

          return [name, isOptional ? v.optional(valibot) : valibot];
        }),
      );

      return v.looseObject(fields);
    });

    const whole = v.union(each);

    return {
      whole: toStandardJsonSchema(whole),
      inside: toStandardJsonSchema(v.object({ row: whole })),
      each: each.map((one) => toStandardJsonSchema(one)),
    };
  },
  arktype: (shapes) => {
    const each = shapes.map((shape): Type =>
      type.raw(
        Object.fromEntries(
          shape.map(([name, field, isOptional]) => [
            isOptional ? `${name}?` : name,
            readField(field).arktype,
          ]),
        ),
      ),
    );

    const whole = each.reduce((all, one): Type => all.or(one));

    return { whole, inside: type.raw({ row: whole }), each };
  },
};

const NAMES = ["a", "b", "c"];

const listFields = <Of>(of: fc.Arbitrary<Of>) =>
  fc.uniqueArray(fc.tuple(fc.constantFrom(...NAMES), of), {
    selector: ([name]) => name,
    minLength: 1,
  });

const SHAPE = listFields(
  fc.tuple(fc.constantFrom(...Object.keys(FIELDS)), fc.nat(2)),
).map((fields): Shape =>
  fields.map(([name, [field, chance]]) => [name, field, chance === 0]),
);

/** A few shapes of an object, and a value that JSON may make something else of. */
export const PLANS = fc.record({
  library: fc.constantFrom(...Object.keys(LIBRARIES)),
  shapes: fc.array(SHAPE, { minLength: 2, maxLength: 3 }),
  fields: listFields(fc.constantFrom(...Object.keys(VALUES))),
  // Whoever writes itself says the same here, and Deed has to look at what it was.
  isWriter: fc.boolean(),
  isInside: fc.boolean(),
});

type Plan = typeof PLANS extends fc.Arbitrary<infer Of> ? Of : never;

export const createPlan = ({ library, shapes, fields, isWriter }: Plan) => {
  const create = LIBRARIES[library];

  if (create === undefined) {
    throw new Error(`There is no library "${library}".`);
  }

  const value = Object.fromEntries(
    fields.map(([name, field]) => [name, VALUES[field]?.()]),
  );

  if (isWriter) {
    Object.defineProperty(value, "toJSON", { value: () => ({ ...value }) });
  }

  return { ...create(shapes), value };
};
