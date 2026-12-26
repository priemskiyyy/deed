import { listSchemas } from "src/agents/known/listSchemas";
import type { Seen } from "src/agents/known/Seen";
import type { ZodCheck } from "src/agents/known/ZodCheck";
import type { ZodDefinition } from "src/agents/known/ZodDefinition";
import type { ZodSchema } from "src/agents/known/ZodSchema";
import { isRecord } from "src/internal/isRecord";
import { listEntries } from "src/rules/listEntries";
import type { Change } from "src/types/agents/Change";

/** Those that change nothing themselves. Those of a later version are in none of these. */
const EXACT = [
  "any",
  "array",
  "bigint",
  "boolean",
  "custom",
  "date",
  "enum",
  "file",
  "intersection",
  "lazy",
  "literal",
  "map",
  "nan",
  "never",
  "nonoptional",
  "null",
  "nullable",
  "number",
  "object",
  "optional",
  "readonly",
  "record",
  "set",
  "string",
  "symbol",
  "template_literal",
  "tuple",
  "undefined",
  "union",
  "unknown",
  "void",
];

/** They have a value for whatever is wrong or not there. */
const FILLING = ["catch", "default", "prefault"];

/** The checks that only look. An `overwrite` is a `trim`, or anything else. */
const LOOKING = [
  "bigint_format",
  "describe",
  "greater_than",
  "length_equals",
  "less_than",
  "max_length",
  "max_size",
  "meta",
  "mime_type",
  "min_length",
  "min_size",
  "multiple_of",
  "number_format",
  "size_equals",
  "string_format",
];

/** What holds a schema for the very same value, except for a union. Out of a `pipe` comes what its last one made. */
const AROUND = ["innerType", "left", "out", "right"];

const isLooking = ({ check = "", format, fn }: ZodCheck, index: number) => {
  // It cuts an address. Whoever has measured it before may refuse what is left.
  if (format === "url") {
    return index === 0;
  }

  return LOOKING.includes(check) || (check === "custom" && fn !== undefined);
};

const findOwn = (def: ZodDefinition): Change => {
  const { type, checks = [], coerce = false, inclusive = true } = def;

  // Some are a check themselves, such as `z.email()`.
  const all = [def, ...checks.map((one) => one._zod.def)].filter(
    ({ check }) => check !== undefined,
  );

  if (coerce || !all.every(isLooking)) {
    return "any";
  }

  if (FILLING.includes(type)) {
    return "filled";
  }

  // It may not go into the first one of a `pipe` again. Of an `xor` two may be true once one of them has left something out.
  if (type === "pipe" || !inclusive) {
    return "inside";
  }

  if (EXACT.includes(type)) {
    return "none";
  }

  return "any";
};

const isZod = (value: unknown): value is ZodSchema =>
  isRecord(value) && "_zod" in value && "~standard" in value;

/** Looks into a schema of Zod: https://zod.dev/packages/core */
export const lookIntoZod = ({
  _zod: { def, innerType },
}: ZodSchema): Seen<ZodSchema> => {
  const fields = listEntries(def);

  return {
    own: [findOwn(def)],
    around: [
      // Of a `lazy`.
      ...listSchemas(innerType, isZod),
      ...fields.flatMap(([name, value]) => {
        if (!AROUND.includes(name)) {
          return [];
        }

        return listSchemas(value, isZod);
      }),
    ],
    inside: fields.flatMap(([name, value]) => {
      if (AROUND.includes(name)) {
        return [];
      }

      return listSchemas(value, isZod);
    }),
  };
};
