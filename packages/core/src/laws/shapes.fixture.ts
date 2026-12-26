import { toStandardJsonSchema } from "@valibot/to-json-schema";
import { type } from "arktype";
import type { Type } from "arktype";
import fc from "fast-check";
import type { Schema } from "src/types/Schema";
import * as v from "valibot";
import { z } from "zod";

/** One field, in the words of each library, and values that it takes. */
type Field = {
  zod: z.ZodType;
  valibot: v.GenericSchema;
  arktype: string | object;
  values: unknown[];
};

/** Two letters for Zod, and four for the others. */
const WAVES = String.fromCodePoint(0x1f44b).repeat(2);

const FIELDS: { [name: string]: Field } = {
  text: {
    zod: z.string(),
    valibot: v.string(),
    arktype: "string",
    values: ["a", "note_1", "", WAVES],
  },
  note: {
    zod: z.string().startsWith("note_"),
    valibot: v.pipe(v.string(), v.regex(/^note_/)),
    arktype: /^note_/,
    values: ["note_1"],
  },
  user: {
    zod: z.string().startsWith("user_"),
    valibot: v.pipe(v.string(), v.regex(/^user_/)),
    arktype: /^user_/,
    values: ["user_1"],
  },
  // JSON Schema has no word for the flag. Zod and ArkType tell it to whoever asks, and Valibot stops.
  anyCase: {
    zod: z.string().regex(/^[a-z]+$/i),
    valibot: v.pipe(v.string(), v.regex(/^\D+$/)),
    arktype: /^[a-z]+$/i,
    values: ["milk", "MILK"],
  },
  address: {
    zod: z.url(),
    valibot: v.pipe(v.string(), v.url()),
    arktype: "string.url",
    values: ["https://a.b"],
  },
  checked: {
    zod: z.string().refine((text) => !text.startsWith("note_")),
    valibot: v.pipe(v.string(), v.regex(/^(?!note_)/)),
    arktype: type("string").narrow((text) => !text.startsWith("note_")),
    values: ["a", "user_1"],
  },
  tenth: {
    zod: z.number().multipleOf(0.1),
    valibot: v.pipe(v.number(), v.multipleOf(0.1)),
    arktype: "number",
    values: [0.2],
  },
  long: {
    zod: z.string().min(3),
    valibot: v.pipe(v.string(), v.minLength(3)),
    arktype: "string >= 3",
    values: ["milk"],
  },
  short: {
    zod: z.string().max(3),
    valibot: v.pipe(v.string(), v.maxLength(3)),
    arktype: "string <= 3",
    values: ["a", ""],
  },
  small: {
    zod: z.number().max(3),
    valibot: v.pipe(v.number(), v.maxValue(3)),
    arktype: "number <= 3",
    values: [1, 3],
  },
  number: {
    zod: z.number(),
    valibot: v.number(),
    arktype: "number",
    values: [1, 100],
  },
  nothing: {
    zod: z.null(),
    valibot: v.null(),
    arktype: "null",
    values: [null],
  },
  maybe: {
    zod: z.string().nullable(),
    valibot: v.nullable(v.string()),
    arktype: "string | null",
    values: [null, "a"],
  },
  // What is `undefined` is missing in JSON, and what is a date is a text.
  anything: {
    zod: z.unknown(),
    valibot: v.unknown(),
    arktype: "unknown",
    values: [undefined, new Date(0), 1, "a"],
  },
  list: {
    zod: z.array(z.string()).min(1),
    valibot: v.pipe(v.array(v.string()), v.minLength(1)),
    arktype: "string[] >= 1",
    values: [["a"], ["a", "b"]],
  },
};

const NAMES = ["a", "b", "c", "d"];
const SECRET = "SECRET";

type Shape = [name: string, field: string][];

/** All of them in one, and each alone. */
type Either = { whole: Schema; each: Schema[] };

const readField = (name: string) => {
  const field = FIELDS[name];

  if (field === undefined) {
    throw new Error(`There is no field "${name}".`);
  }

  return field;
};

/** Around the shapes, because each of them has a place of its own in JSON Schema. */
type Around = "nothing" | "null" | "list" | "beside" | "besideOrNull";

/** An object of these keeps what nobody declared. Without `kind` only the fields tell the shapes apart. */
const LIBRARIES: {
  [name: string]: (shapes: Shape[], around: Around, hasKind: boolean) => Either;
} = {
  zod: (shapes, around, hasKind) => {
    const each = shapes.map((shape, index) =>
      z.looseObject({
        ...Object.fromEntries(
          shape.map(([name, field]) => [name, readField(field).zod]),
        ),
        ...(hasKind && { kind: z.literal(index) }),
      }),
    );

    const either = z.union(each);

    // Here each side says that it is all, although both are there.
    const both = z
      .object({ id: z.string() })
      .and(z.union(each.map((one) => one.strip())));

    const whole = {
      nothing: either,
      null: either.nullable(),
      list: z.array(either),
      beside: both,
      besideOrNull: both.nullable(),
    };

    return { whole: whole[around], each };
  },
  valibot: (shapes, around, hasKind) => {
    const each = shapes.map((shape, index) => {
      const fields: { [name: string]: v.GenericSchema } = {
        ...Object.fromEntries(
          shape.map(([name, field]) => [name, readField(field).valibot]),
        ),
        ...(hasKind && { kind: v.literal(index) }),
      };

      return v.looseObject(fields);
    });

    const either = v.union(each);
    const both = v.intersect([v.looseObject({ id: v.string() }), either]);

    const whole = {
      nothing: either,
      null: v.nullable(either),
      list: v.array(either),
      beside: both,
      besideOrNull: v.nullable(both),
    };

    return {
      whole: toStandardJsonSchema(whole[around]),
      each: each.map((one) => toStandardJsonSchema(one)),
    };
  },
  arktype: (shapes, around, hasKind) => {
    const each = shapes.map((shape, index): Type =>
      type.raw({
        ...Object.fromEntries(
          shape.map(([name, field]) => [
            // It writes that an `unknown` may be missing, also where it may not.
            field === "anything" ? `${name}?` : name,
            readField(field).arktype,
          ]),
        ),
        ...(hasKind && { kind: `${index}` }),
      }),
    );

    const either = each.reduce((all, one): Type => all.or(one));

    const both = type({ id: "string" }).and(either);

    const whole = {
      nothing: either,
      null: either.or("null"),
      list: either.array(),
      beside: both,
      besideOrNull: both.or("null"),
    };

    return { whole: whole[around], each };
  },
};

/** A few shapes of an object, and a value of the first one. What the first does not name is a secret. */
export const EITHERS = fc
  .record({
    library: fc.constantFrom(...Object.keys(LIBRARIES)),
    shapes: fc.array(
      fc
        .dictionary(
          fc.constantFrom(...NAMES),
          fc.constantFrom(...Object.keys(FIELDS)),
          { minKeys: 1, maxKeys: 3 },
        )
        .map((shape) => Object.entries(shape)),
      { minLength: 2, maxLength: 3 },
    ),
    around: fc.constantFrom<Around>(
      "nothing",
      "null",
      "list",
      "beside",
      "besideOrNull",
    ),
    hasKind: fc.boolean(),
    secrets: fc.subarray(NAMES),
    pick: fc.nat(),
  })
  .map(({ library, shapes, around, hasKind, secrets, pick }) => {
    const [first = []] = shapes;

    const value = {
      ...Object.fromEntries(secrets.map((name) => [name, SECRET])),
      ...Object.fromEntries(
        first.map(([name, field]) => {
          const { values } = readField(field);

          return [name, values[pick % values.length]];
        }),
      ),
      ...(hasKind && { kind: 0 }),
      ...(around.startsWith("beside") && { id: "1" }),
    };

    return { library, shapes, around, hasKind, value };
  });

export const createEither = ({
  library,
  shapes,
  around,
  hasKind,
}: {
  library: string;
  shapes: Shape[];
  around: Around;
  hasKind: boolean;
}) => {
  const create = LIBRARIES[library];

  if (create === undefined) {
    throw new Error(`There is no library "${library}".`);
  }

  return create(shapes, around, hasKind);
};
