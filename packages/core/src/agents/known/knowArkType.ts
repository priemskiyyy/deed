import { followRef } from "src/agents/followRef";
import { askSchema } from "src/agents/known/askSchema";
import type { Knowing } from "src/agents/known/Knowing";
import { learn } from "src/agents/known/learn";
import { nameRecords } from "src/agents/known/nameRecords";
import { NOTE } from "src/agents/known/NOTE";
import { noteRecord } from "src/agents/known/noteRecord";
import { SILENT } from "src/agents/known/SILENT";
import { mapParts } from "src/agents/mapParts";
import { readParts } from "src/agents/readParts";
import { nameValue } from "src/rules/nameValue";
import type { JsonSchema } from "src/types/agents/JsonSchema";
import type { Library } from "src/types/agents/Library";
import type { Schema } from "src/types/Schema";

type ArkTypeNode = { isRoot?: () => boolean };

/** What Deed reads of a type of ArkType: https://arktype.io/docs/type-api */
type ArkType = Schema & {
  /** What comes out of it. That is a type as well, and it changes nothing any more. */
  out: ArkType;
  select: (selector: { where: (node: ArkTypeNode) => boolean }) => ArkType[];
};

type Context = { base: JsonSchema };

type PatternContext = Context & { pattern: string; flags?: string };

const notePattern = ({
  base,
  pattern,
  flags = "",
}: PatternContext): JsonSchema => ({
  ...base,
  [NOTE.expressions]: [...readParts(base[NOTE.expressions]), [pattern, flags]],
});

/** What ArkType has no words for, by its own names for that: https://arktype.io/docs/configuration#tojsonschema */
const NOTES = {
  patternFlags: notePattern,
  patternIntersection: notePattern,
  indexKey: noteRecord,
  /** Everything else, also what a later version has no words for. */
  default: ({ base }: Context): JsonSchema => ({
    ...base,
    [NOTE.untold]: true,
  }),
};

const isArkType = (schema: Schema): schema is ArkType =>
  "select" in schema && "out" in schema;

/** Finds the types behind a part by what they are written as. Of two that are written alike, both have to say the same. */
const createLibrary = (
  schemas: ArkType[],
  tell: (schema: Schema) => JsonSchema,
): Library => {
  const all = new Map<string | null, ArkType[]>();
  const found = new WeakMap<JsonSchema, ArkType[]>();

  const nameSchema = (inside: Schema) => {
    try {
      const { $defs, ...part } = tell(inside);
      const { $ref } = part;

      return nameValue($ref === undefined ? part : followRef($ref, { $defs }));
    } catch {
      // It has no words for this one, so nobody asks about it.
      return undefined;
    }
  };

  const collect = () => {
    const types = schemas.flatMap((schema) =>
      schema.select({ where: (node) => node.isRoot?.() === true }),
    );

    for (const type of types) {
      const name = nameSchema(type);

      if (name !== undefined) {
        all.set(name, [...(all.get(name) ?? []), type]);
      }
    }
  };

  const find = (part: JsonSchema) => {
    if (all.size === 0) {
      collect();
    }

    const { $defs: _, ...rest } = part;
    const types = found.get(part) ?? all.get(nameValue(rest)) ?? [];

    found.set(part, types);

    return types;
  };

  return {
    ask: (part, value) => {
      const [answer = "unclear", ...others] = new Set(
        find(part).map((type) => askSchema(type, value)),
      );

      if (others.length > 0) {
        return "unclear";
      }

      return answer;
    },
    // It checks what comes out last, and nothing changes it after that.
    findChange: () => "none",
  };
};

export const knowArkType: Knowing = ({ schema, side, write }) => {
  const tell = (inside: Schema) =>
    learn(
      mapParts(write(inside), nameRecords),
      mapParts(write(inside, { fallback: NOTES }), nameRecords),
    );

  const root = tell(schema);

  // An app may have put something of its own around it.
  if (!isArkType(schema)) {
    return { root, library: SILENT };
  }

  // A type that changes a value is written as what comes out of it, and may not take that again.
  const schemas = side === "input" ? [schema] : [schema, schema.out];

  return { root, library: createLibrary(schemas, tell) };
};
