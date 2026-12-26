import { type } from "arktype";
import type { Type } from "arktype";
import fc from "fast-check";
import type { Schema } from "src/types/Schema";
import { z } from "zod";

const NAMES = ["a", "b", "cc", "dd"];

/** What a schema says about its fields: a word for each, or one for all that have the right name. */
type Kind = "check" | "each" | "flag" | "length" | "list";

type Side = { kind: Kind; names: string[]; isClosed: boolean };

/** Something that names a few fields, and lets others through unless it is closed. */
const SIDE = fc
  .record({
    kind: fc.constantFrom<Kind>("check", "each", "flag", "length", "list"),
    names: fc.subarray(NAMES, { minLength: 1, maxLength: 3 }),
    isClosed: fc.boolean(),
  })
  .map(({ kind, names, isClosed }): Side => {
    if (kind === "length") {
      return {
        kind,
        names: NAMES.filter(({ length }) => length > 1),
        isClosed,
      };
    }

    return { kind, names, isClosed };
  });

const createExpression = (names: string[]) =>
  new RegExp(`^(?:${names.join("|").toUpperCase()})$`, "i");

const createZod = ({ kind, names, isClosed }: Side): z.ZodType => {
  const key = {
    check: () => z.string().refine((name) => names.includes(name)),
    flag: () => z.string().regex(createExpression(names)),
    length: () => z.string().min(2),
    list: () => z.enum(names),
  };

  if (kind === "each") {
    const fields = Object.fromEntries(
      names.map((name) => [name, z.string().optional()]),
    );

    if (isClosed) {
      return z.strictObject(fields);
    }

    return z.looseObject(fields);
  }

  if (isClosed) {
    return z.partialRecord(key[kind](), z.string());
  }

  return z.looseRecord(key[kind](), z.string());
};

/** Its records always let others through. */
const createArkType = ({ kind, names }: Side): Type => {
  if (kind === "length") {
    return type.raw({ "[string >= 2]": "string" });
  }

  return type.raw(
    Object.fromEntries(names.map((name) => [`${name}?`, "string"])),
  );
};

type Shape = { schema: Schema; names: string[] };

type Options = { sides: Side[]; isTogether: boolean; isOffered: boolean };

/** Shapes with their names, and all of it as one schema. */
type Library = (options: Options) => { shapes: Shape[]; schema: Schema };

const listNames = (sides: Side[]) => sides.flatMap(({ names }) => names);

const LIBRARIES: { [name: string]: Library } = {
  zod: ({ sides, isTogether, isOffered }) => {
    const schemas = sides.map(createZod);

    const named = isTogether
      ? [
          {
            schema: schemas.reduce((all, one) => all.and(one)),
            names: listNames(sides),
          },
        ]
      : schemas.map((schema, index) => ({
          schema,
          names: listNames(sides.slice(index, index + 1)),
        }));

    const nothing = { schema: z.looseObject({}), names: [] };
    const shapes = isOffered ? [...named, nothing] : named;

    return { shapes, schema: z.union(shapes.map(({ schema }) => schema)) };
  },
  arktype: ({ sides, isTogether }) => {
    const schema = sides.map(createArkType).reduce((all, one): Type => {
      if (isTogether) {
        return all.and(one);
      }

      return all.or(one);
    });

    return { shapes: [{ schema, names: listNames(sides) }], schema };
  },
};

/** A few sides, together or as the shapes of a union, and a value. */
export const RECORDS = fc
  .record({
    library: fc.constantFrom(...Object.keys(LIBRARIES)),
    sides: fc.array(SIDE, { minLength: 1, maxLength: 3 }),
    isTogether: fc.boolean(),
    /** Whether there is also a shape that takes everything and names nothing. */
    isOffered: fc.boolean(),
    given: fc.subarray(NAMES, { minLength: 1 }),
  })
  .map(({ library, given, ...options }) => ({
    ...options,
    library,
    value: Object.fromEntries(given.map((name) => [name, "x"])),
    create: () => {
      const { [library]: write } = LIBRARIES;

      if (write === undefined) {
        throw new Error(`There is no library "${library}".`);
      }

      return write(options);
    },
  }));
