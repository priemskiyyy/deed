import { ANYTHING } from "src/agents/ANYTHING";
import { createFits } from "src/agents/createFits";
import { findOrigin } from "src/agents/findOrigin";
import { followRef } from "src/agents/followRef";
import { hasNames } from "src/agents/hasNames";
import { hasType } from "src/agents/hasType";
import { hidesContent } from "src/agents/hidesContent";
import { hidesItems } from "src/agents/hidesItems";
import { isDescribed } from "src/agents/isDescribed";
import { isJoined } from "src/agents/isJoined";
import { isMute } from "src/agents/known/isMute";
import { NOTE } from "src/agents/known/NOTE";
import { SILENT } from "src/agents/known/SILENT";
import { letsMoreThrough } from "src/agents/letsMoreThrough";
import { listNaming } from "src/agents/listNaming";
import { listSides } from "src/agents/listSides";
import { mayBring } from "src/agents/mayBring";
import { readParts } from "src/agents/readParts";
import { isRecord } from "src/internal/isRecord";
import type { Found } from "src/types/agents/Found";
import type { Json } from "src/types/agents/Json";
import type { JsonSchema } from "src/types/agents/JsonSchema";
import type { Known } from "src/types/agents/Known";

/** They may name something too, and none of the libraries writes them. */
const UNKNOWN = [
  "$dynamicRef",
  "$recursiveRef",
  "dependentSchemas",
  "if",
  "unevaluatedItems",
  "unevaluatedProperties",
];

const UNCLEAR =
  'Nobody knows which of its shapes it is. Give each a field that tells them apart, such as `kind: "note"`.';

const UNASKED =
  "Nobody knows which of its shapes it is, because there is something around its schema. Give Deed the schema as its library made it.";

const UNNAMED =
  "Its schema does not say what is in it. An `any` and an `unknown` name nothing.";

const refuseUnknown = (part: JsonSchema) => {
  if (Array.isArray(part)) {
    throw new Error("A list is no schema. Older ones say `items` that way.");
  }

  const unknown = UNKNOWN.find((keyword) => (part[keyword] ?? false) !== false);

  if (unknown !== undefined) {
    throw new Error(`Nobody knows what "${unknown}" names in a schema.`);
  }
};

/** An address is an object here and a text over there. Then no name says anything about it any more. */
const refuseOther = (value: Json, part: JsonSchema) => {
  const { type = hasNames(part) ? "object" : undefined } = part;

  if (!hasType(value, type)) {
    throw new Error("As JSON it is something else than its schema says.");
  }
};

/** Whether a record says something about a field of this name. */
type Takes = (part: JsonSchema, name: string) => boolean;

type Choose = (found: Found, keyword: unknown, beside: unknown[]) => unknown[];

/** Who speaks about a value: the shapes that it is, and all that it may be. */
type Speaking<Part = JsonSchema> = { sure: Part[]; possible: Part[] };

/** What a part says about one of a list. Somebody who lets it through without a word says `{}`. */
const listAboutItem = (value: Json[], part: JsonSchema, index: number) => {
  const { [index]: about = part["items"] } = readParts(part["prefixItems"]);

  if (about !== undefined) {
    return [about];
  }

  if (letsMoreThrough(value, part)) {
    return [ANYTHING];
  }

  return [];
};

/**
 * Leaves of a value only what a part of this schema names. Zod and Valibot do so by themselves, and ArkType keeps whatever nobody declared. An object that names no field at all, such as a record, names whatever is in it. Throws where nobody can know what is named.
 */
export const createCut = (known: Known) => {
  const { root, library } = known;
  const { surely, perhaps, loosely } = createFits(known);

  /** A library that cannot be asked has still written which names a record takes, and JSON changes none. Zod may write a loose one like any other, so there only a proof counts. */
  const names = library === SILENT ? createFits({ root }).surely : perhaps;

  const createUnclear = () => new Error(library === SILENT ? UNASKED : UNCLEAR);

  /** Throws when nobody knows which one it is, because then nobody knows what it names. */
  const chooseShapes: Choose = (found, keyword, beside) => {
    const shapes = readParts(keyword);

    if (keyword === undefined) {
      return [];
    }

    const sure = shapes.filter((shape) => surely.fits(found, shape, beside));

    if (sure.length > 0) {
      return sure;
    }

    const loose = shapes.filter((shape) => loosely.fits(found, shape, beside));

    // A text has nothing in it that a guess could give away.
    if (loose.length > 1 && !isRecord(found.json)) {
      return [];
    }

    if (loose.length !== 1) {
      throw createUnclear();
    }

    return loose;
  };

  const choosePossible: Choose = (found, keyword, beside) =>
    readParts(keyword).filter((shape) => perhaps.fits(found, shape, beside));

  /** Everything that speaks about this very value, each once. */
  const listParts = (found: Found, schemas: unknown[], choose: Choose) => {
    const parts = new Set<JsonSchema>();

    const visit = (part: unknown, beside: unknown[]) => {
      if (!isRecord(part) || parts.has(part)) {
        return;
      }

      const { $ref, allOf, anyOf, oneOf } = part;

      refuseUnknown(part);
      parts.add(part);

      for (const [side, others] of listSides(readParts(allOf), beside)) {
        visit(side, others);
      }

      for (const shape of [
        ...choose(found, anyOf, beside),
        ...choose(found, oneOf, beside),
      ]) {
        visit(shape, beside);
      }

      if ($ref !== undefined) {
        visit(followRef($ref, root), beside);
      }
    };

    for (const [schema, others] of listSides(schemas, [])) {
      visit(schema, others);
    }

    return Array.from(parts);
  };

  const mayTake: Takes = ({ propertyNames }, name) =>
    perhaps.fits({ json: name, was: name }, propertyNames);

  /** What a part itself says about a field: about this one, or about all that it does not name. */
  const listOwn = (
    part: JsonSchema,
    { name, isTaking }: { name: string; isTaking: Takes },
  ) => {
    const { additionalProperties } = part;
    const naming = listNaming(part, name);

    if (naming.length > 0) {
      return naming;
    }

    if (isDescribed(additionalProperties) && isTaking(part, name)) {
      return [additionalProperties];
    }

    return [];
  };

  /** What a part says about a field, `ANYTHING` if it lets it through. */
  const listAbout = (
    value: Json,
    part: JsonSchema,
    field: { name: string; isTaking: Takes },
  ) => {
    const own = listOwn(part, field);

    if (isMute(library) && isJoined(part)) {
      return [...own, ANYTHING];
    }

    if (own.length === 0 && letsMoreThrough(value, part)) {
      return [ANYTHING];
    }

    return own;
  };

  /** Whether a part that nobody is sure of has a word for this field. A record has one for every name that it takes. */
  const mayName = (part: JsonSchema, name: string) => {
    const { additionalProperties = false } = part;

    return (
      listOwn(part, { name, isTaking: mayTake }).length > 0 ||
      (additionalProperties !== false && !hasNames(part) && mayTake(part, name))
    );
  };

  /** What gets lost here gets lost without a word, unless somebody says so. */
  const refuseLosing = (
    possible: JsonSchema[],
    isNaming: (part: JsonSchema) => boolean,
  ) => {
    if (possible.some(isNaming)) {
      throw createUnclear();
    }
  };

  const cutFields = (
    value: { [name: string]: Json },
    origin: { [name: string]: unknown },
    { sure, possible }: Speaking,
  ) => {
    const records = sure.filter(
      ({ propertyNames }) => propertyNames !== undefined,
    );

    /** Any record would have refused a name that is not its own, unless it lets others through, somebody has changed it afterwards, or somebody beside it has that field. */
    const takes: Takes = (part, name) => {
      const isOpen =
        part[NOTE.loose] === true ||
        library?.findChange(part) === "any" ||
        sure.some((one) => one !== part && mayBring(one, { name, value }));

      return (isOpen ? surely : names).fits(
        { json: name, was: name },
        part["propertyNames"],
      );
    };

    /** Whether a field stays here when nobody says a word about it. A record may say which names it takes. */
    const isForNobody = (name: string) =>
      sure.some(hasNames) ||
      (records.length > 0 && !records.some((part) => takes(part, name)));

    return Object.fromEntries(
      Object.entries(value).flatMap(([name, field]) => {
        const schemas = sure.flatMap((part) =>
          listAbout(value, part, { name, isTaking: takes }),
        );

        const isSaid = schemas.some((about) => about !== ANYTHING);

        if (!isSaid && isForNobody(name)) {
          refuseLosing(possible, (part) => mayName(part, name));

          return [];
        }

        const about = {
          sure: schemas,
          possible: possible.flatMap((part) =>
            listAbout(value, part, { name, isTaking: mayTake }),
          ),
        };

        return [[name, cut({ json: field, was: origin[name] }, about)]];
      }),
    );
  };

  const cutItems = (
    value: Json[],
    origin: { [name: string]: unknown },
    { sure, possible }: Speaking,
  ) => {
    if (hidesItems(sure)) {
      throw new Error(UNNAMED);
    }

    const starts = sure.map(({ prefixItems }) => readParts(prefixItems));
    const named = Math.max(...starts.map(({ length }) => length));

    // Valibot says nothing about what follows in a loose one.
    const isWhole = sure.some(({ items = false }) => items !== false);

    const kept = value.slice(0, isWhole ? value.length : named);

    if (kept.length < value.length) {
      refuseLosing(
        possible,
        ({ prefixItems, items = false }) =>
          items !== false || readParts(prefixItems).length > kept.length,
      );
    }

    return kept.map((json, index) =>
      cut(
        { json, was: origin[index] },
        {
          sure: sure.flatMap((part) => listAboutItem(value, part, index)),
          possible: possible.flatMap((part) =>
            listAboutItem(value, part, index),
          ),
        },
      ),
    );
  };

  const cut = (found: Found, schemas: Speaking<unknown>): Json => {
    const { json } = found;

    // Nothing says nothing.
    if (json === null) {
      return json;
    }

    const sure = listParts(found, schemas.sure, chooseShapes);

    for (const part of sure) {
      refuseOther(json, part);
    }

    if (typeof json !== "object") {
      return json;
    }

    if (hidesContent(json, sure)) {
      throw new Error(UNNAMED);
    }

    const origin = findOrigin(found) ?? {};
    const possible = listParts(found, schemas.possible, choosePossible);

    if (Array.isArray(json)) {
      return cutItems(json, origin, { sure, possible });
    }

    return cutFields(json, origin, { sure, possible });
  };

  return (found: Found, schemas: unknown[]) =>
    cut(found, { sure: schemas, possible: schemas });
};
