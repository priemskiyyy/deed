import { ANYTHING } from "src/agents/ANYTHING";
import { createNeighbours } from "src/agents/createNeighbours";
import { findOrigin } from "src/agents/findOrigin";
import { fitsNumber } from "src/agents/fitsNumber";
import { fitsText } from "src/agents/fitsText";
import { followRef } from "src/agents/followRef";
import { hasNames } from "src/agents/hasNames";
import { hasType } from "src/agents/hasType";
import { hidesContent } from "src/agents/hidesContent";
import { hidesItems } from "src/agents/hidesItems";
import { isDescribed } from "src/agents/isDescribed";
import { isJoined } from "src/agents/isJoined";
import { isStrict } from "src/agents/isStrict";
import { isMute } from "src/agents/known/isMute";
import { NOTE } from "src/agents/known/NOTE";
import { SILENT } from "src/agents/known/SILENT";
import { listNaming } from "src/agents/listNaming";
import { listSides } from "src/agents/listSides";
import { mayBeObject } from "src/agents/mayBeObject";
import { mayHaveType } from "src/agents/mayHaveType";
import { readNumber } from "src/agents/readNumber";
import { readParts } from "src/agents/readParts";
import { isAlike } from "src/internal/isAlike";
import { isPlain } from "src/internal/isPlain";
import { isRecord } from "src/internal/isRecord";
import { nameValue } from "src/rules/nameValue";
import type { Found } from "src/types/agents/Found";
import type { Json } from "src/types/agents/Json";
import type { JsonSchema } from "src/types/agents/JsonSchema";
import type { Known } from "src/types/agents/Known";

type Fits = (found: Found, part: unknown, beside?: unknown[]) => boolean;

const NOBODY: unknown[] = [];

/** For what is deeper down in a value that somebody else speaks about too. */
const SOMEBODY: unknown[] = [{}];

/** For what is deeper down in a value that somebody else only lets through. */
const PASSING = [ANYTHING];

/** They say when a value is wrong, and nobody here reads them. ArkType writes a `not` for "no 0". */
const UNREAD = ["contains", "dependentRequired", "not"];

/** How the libraries write that something is never there. */
const isNever = (part: unknown) => {
  if (!isRecord(part)) {
    return part === false;
  }

  const { not } = part;

  return not === true || (isRecord(not) && Object.keys(not).length === 0);
};

/** Whether JSON has made something else of it: a text of a date, or `null` of `NaN`. */
const isOther = ({ json, was }: Found) => {
  if (isRecord(json) && isRecord(was)) {
    return !isAlike(json, was);
  }

  return was !== json;
};

/** A date is a text in JSON, and its schema may be written as one. What else JSON has changed, nobody can tell. */
const isText = ({ json, was }: Found) =>
  typeof json === "string" && isRecord(was) && !Array.isArray(was);

const isBetween = (value: number, least: unknown, most: unknown) =>
  value >= readNumber(least, -Infinity) && value <= readNumber(most, Infinity);

const hasTwins = (value: Json[]) =>
  new Set(value.map(nameValue)).size < value.length;

/** A field that is `undefined` counts for a library, and JSON has left it out. */
const hasRightSize = (
  { json, was }: Found,
  { minProperties, maxProperties }: JsonSchema,
  { isSure }: { isSure: boolean },
) => {
  const isRight = (value: unknown) =>
    isRecord(value) &&
    isBetween(Object.keys(value).length, minProperties, maxProperties);

  if (isSure) {
    return isRight(json) && isRight(was);
  }

  return isRight(json) || isRight(was);
};

const fitsExactly = (
  found: Found,
  part: JsonSchema,
  { isSure }: { isSure: boolean },
) => {
  const { json: value } = found;

  if (isSure && UNREAD.some((keyword) => keyword in part)) {
    return false;
  }

  if (typeof value === "string") {
    return fitsText(value, part, { isSure });
  }

  if (typeof value === "number") {
    return fitsNumber(value, part, { isSure });
  }

  if (Array.isArray(value)) {
    return (
      isBetween(value.length, part["minItems"], part["maxItems"]) &&
      (part["uniqueItems"] !== true || !hasTwins(value))
    );
  }

  if (typeof value === "object" && value !== null) {
    return hasRightSize(found, part, { isSure });
  }

  return true;
};

type Inside = {
  /** `undefined` where JSON has left it out. */
  json: Json | undefined;
  was: unknown;
  about: unknown;
  deeper: unknown[];
};

/** Who else speaks about a value, and what it was before it became JSON. */
type Around = { beside: unknown[]; origin: { [name: string]: unknown } };

type Fitting = { fits: Fits };

/** How sure somebody wants to be. */
type Looks = {
  /** A proof. */
  surely: Fitting;
  /** What looks wrong may be right all the same: JSON has changed it, somebody beside has let it through, a text was cut after it was checked. */
  perhaps: Fitting;
  /** Refuses only what is a certain no, for when nothing else is left. */
  loosely: Fitting;
};

type FittingOptions = {
  known: Known;
  look: keyof Looks;
  /** One look asks another one. */
  readLooks: () => Looks;
};

const createFitting = ({
  known: { root, library },
  look,
  readLooks,
}: FittingOptions): Fitting => {
  const isSure = look === "surely";
  // What JSON Schema says about a value in detail, a library knows better.
  const isLoose = look === "loosely" || (library !== undefined && !isSure);

  /** JSON changes no name, so `loosely` may ask the same as `perhaps`. */
  const fitsName = (name: string, names: unknown) => {
    const { surely, perhaps } = readLooks();

    return (isSure ? surely : perhaps).fits({ json: name, was: name }, names);
  };

  /** Whether a record says something about a field of this name. A loose one lets other names through. Where a name only may be its own, a proof still checks the field, and nobody else does. */
  const isTaken = (name: string, { propertyNames }: JsonSchema) => {
    const { surely, perhaps } = readLooks();

    return (isSure ? perhaps : surely).fits(
      { json: name, was: name },
      propertyNames,
    );
  };

  // With an answer in an answer in an answer, each step would ask twice as often as the one before.
  const looked = new Map(
    [NOBODY, SOMEBODY, PASSING].map((beside) => [
      beside,
      new WeakMap<object, Map<JsonSchema, boolean>>(),
    ]),
  );

  const mayHave = createNeighbours(root);

  /** Who stands beside what is in a value. Without a proof somebody there may have let anything through. */
  const findDeeper = (beside: unknown[]) => {
    if (isSure || beside.length === 0) {
      return NOBODY;
    }

    if (beside.every((one) => one === ANYTHING)) {
      return PASSING;
    }

    return SOMEBODY;
  };

  const fitsInside = ({ json, was, about, deeper }: Inside) => {
    // What says nothing is how ArkType and Effect write a date, a class and whatever else they cannot write.
    if (isSure && !isDescribed(about)) {
      return false;
    }

    if (json !== undefined) {
      return fits({ json, was }, about, deeper);
    }

    return !isSure && (was === undefined || !isNever(about));
  };

  /** What only refers to another part is that one. */
  const resolve = (part: unknown): JsonSchema => {
    if (!isRecord(part)) {
      return {};
    }

    const { $ref } = part;

    if ($ref === undefined || NOTE.source in part) {
      return part;
    }

    return resolve(followRef($ref, root));
  };

  const findChange = (part: unknown) => library?.findChange(resolve(part));

  /** A field may be missing that a library fills in, or that nobody asks for. */
  const mayBeMissing = (part: JsonSchema, name: string) => {
    if (library === undefined) {
      return false;
    }

    const { required, additionalProperties } = part;
    const naming = listNaming(part, name);

    if (naming.length === 0 && !readParts(required).includes(name)) {
      return true;
    }

    // Zod writes that a record asks for all of its names, whether they may be missing or not.
    const [about = additionalProperties] = naming;

    return library.ask(resolve(about), undefined) !== "refuses";
  };

  const fitsItems = (
    value: Json[],
    part: JsonSchema,
    { beside, origin }: Around,
  ) => {
    const { items, prefixItems } = part;
    const first = readParts(prefixItems);
    const deeper = findDeeper(beside);

    return value.every((json, index) => {
      const about = index < first.length ? first[index] : items;

      return (
        about === undefined ||
        fitsInside({ json, was: origin[index], about, deeper })
      );
    });
  };

  const fitsFields = (
    value: { [name: string]: Json },
    part: JsonSchema,
    { beside, origin }: Around,
  ) => {
    const { properties, propertyNames, additionalProperties, required } = part;

    // Whoever asks an object of a class for a field gets it, and JSON does not write it.
    const hidden = Object.keys(properties ?? {}).filter(
      (name) => name in origin,
    );

    const names = new Set([
      ...Object.keys(value),
      ...Object.keys(origin),
      ...hidden,
    ]);

    const deeper = findDeeper(
      isMute(library) && isJoined(part) ? [...beside, part] : beside,
    );

    // Zod may write a loose record like any other. So where nobody can ask, a wrong name is no certain no.
    const isOpen = part[NOTE.loose] === true || (isLoose && isMute(library));

    // For Zod `a.and(b)` is both together, and still it writes about each that no other field may be there. JSON Schema says no to that, so it never counts as a proof.
    const isExcused = (name: string) =>
      !isSure &&
      // Nobody but a `toJSON` has seen it, and the library has not refused it.
      (!(name in origin) ||
        findChange(part) === "any" ||
        (part[NOTE.closed] !== true &&
          beside.some((one) => mayHave(one, { name, value }))));

    const isMissing = (name: unknown) =>
      typeof name === "string" &&
      !Object.hasOwn(value, name) &&
      (isSure || !names.has(name)) &&
      !mayBeMissing(part, name);

    /** Whether somebody beside it may have put something there where this one has found nothing. */
    const isFilled = (name: string) =>
      mayBeMissing(part, name) &&
      beside.some(
        (one) =>
          one !== ANYTHING &&
          findChange(one) !== "none" &&
          mayHave(one, { name, value }),
      );

    if (readParts(required).some(isMissing)) {
      return false;
    }

    return Array.from(names).every((name) => {
      const json = Object.hasOwn(value, name) ? value[name] : undefined;
      const { [name]: was } = origin;
      const naming = listNaming(part, name);

      if (isFilled(name)) {
        return true;
      }

      const isMisnamed = !isOpen && !fitsName(name, propertyNames);

      // For JSON Schema a field that somebody names needs a right name as well.
      if (isMisnamed && (isSure || naming.length === 0)) {
        return isExcused(name) || (!isSure && findChange(part) === "filled");
      }

      if (naming.length > 0) {
        return naming.every((about) =>
          fitsInside({ json, was, about, deeper }),
        );
      }

      if (isOpen && !isTaken(name, part)) {
        return true;
      }

      if (additionalProperties === false) {
        return isExcused(name);
      }

      if (isDescribed(additionalProperties)) {
        return fitsInside({ json, was, about: additionalProperties, deeper });
      }

      if (!isSure || additionalProperties === undefined) {
        return true;
      }

      // After named fields anything may follow, also a date. A record of anything may be one of dates.
      return (
        hasNames(part) &&
        (json === undefined || fits({ json, was: json }, additionalProperties))
      );
    });
  };

  /** ArkType writes no more than a `type` and a length where JSON Schema has no words for what is in it. A part without a `type` leaves that to others. */
  const isEmpty = (value: object, part: JsonSchema) =>
    isSure &&
    (hidesContent(value, [part]) || hidesItems([part])) &&
    part["type"] !== undefined;

  /** A record of Zod takes no map and no object of a class, and JSON makes a plain one of both. */
  const isRefusedClass = (part: JsonSchema, origin: object) =>
    isSure && part["type"] === "object" && !hasNames(part) && !isPlain(origin);

  const fitsWithin = (found: Found, part: JsonSchema, beside: unknown[]) => {
    const { json } = found;
    const origin = findOrigin(found);

    if (origin === undefined || typeof json !== "object" || json === null) {
      return true;
    }

    if (isEmpty(json, part)) {
      return false;
    }

    if (Array.isArray(json)) {
      return fitsItems(json, part, { beside, origin });
    }

    return (
      !isRefusedClass(part, origin) &&
      fitsFields(json, part, { beside, origin })
    );
  };

  /** Whether none of the others may be true as well. */
  const isOnlyOne = (found: Found, shapes: unknown, beside: unknown[]) =>
    readParts(shapes).filter((shape) =>
      readLooks().perhaps.fits(found, shape, beside),
    ).length === 1;

  const fitsType = (json: Json, part: JsonSchema) => {
    if (isLoose) {
      return mayHaveType(json, part);
    }

    return (
      hasType(json, part["type"]) ||
      (!isSure && mayBeObject(json, part) && hasType({}, part["type"]))
    );
  };

  /** Whether nobody beside a part can be the reason why the library refuses it: they change nothing, and it refuses no name. */
  const isOnItsOwn = (part: JsonSchema, beside: unknown[]) =>
    beside.length === 0 ||
    (beside.every((one) => isRecord(one) && findChange(one) === "none") &&
      !isStrict(part, root));

  /** What the library says about it, and `undefined` where it leaves that open, or where nobody knows the library. */
  const hear = (found: Found, part: JsonSchema, beside: unknown[]) => {
    const answer = library?.ask(resolve(part), found.was);

    if (answer === undefined) {
      return undefined;
    }

    if (isSure) {
      return answer === "takes";
    }

    if (answer === "takes" || answer === "changes") {
      return true;
    }

    if (
      answer === "refuses" &&
      (!isRecord(found.was) || isOnItsOwn(part, beside))
    ) {
      return false;
    }

    return undefined;
  };

  /** Whoever changes a value after it was checked makes half of a whole number, and something else of one certain text. A default is one of those that are allowed, or TypeScript would have said so. Where nobody can ask, certain values still tell shapes apart. */
  const soften = (part: JsonSchema): JsonSchema => {
    const isChanged = findChange(part) === "any";

    if (!isChanged && library !== SILENT) {
      return part;
    }

    const { type, const: _, enum: __, ...others } = part;
    const kept = isChanged ? others : part;

    return { ...kept, type: type === "integer" ? "number" : type };
  };

  const check = (found: Found, written: JsonSchema, beside: unknown[]) => {
    const isHeard = hear(found, written, beside);

    if (isHeard !== undefined) {
      return isHeard;
    }

    if (isOther(found) && !(isLoose && isText(found))) {
      return !isSure;
    }

    const { json } = found;
    const part = soften(written);
    const { $ref, allOf, anyOf, oneOf, enum: values } = part;

    const isValue = (one: unknown) =>
      one === json || (isRecord(json) && nameValue(one) === nameValue(json));

    const isOneOfThem =
      fitsType(json, part) &&
      (!("const" in part) || isValue(part["const"])) &&
      (!Array.isArray(values) || values.some(isValue));

    return (
      isOneOfThem &&
      ($ref === undefined || fits(found, followRef($ref, root), beside)) &&
      listSides(readParts(allOf), beside).every(([side, others]) =>
        fits(found, side, others),
      ) &&
      [anyOf, oneOf].every(
        (shapes) =>
          shapes === undefined ||
          readParts(shapes).some((shape) => fits(found, shape, beside)),
      ) &&
      (oneOf === undefined || !isSure || isOnlyOne(found, oneOf, beside)) &&
      (isLoose || fitsExactly(found, part, { isSure })) &&
      fitsWithin(found, part, beside)
    );
  };

  const fits: Fits = (found, part, beside = NOBODY) => {
    const { json } = found;

    if (isNever(part)) {
      return false;
    }

    if (!isRecord(part)) {
      return true;
    }

    const answers = looked.get(beside);

    if (typeof json !== "object" || json === null || answers === undefined) {
      return check(found, part, beside);
    }

    const all = answers.get(json) ?? new Map<JsonSchema, boolean>();
    const isRight = all.get(part) ?? check(found, part, beside);

    answers.set(json, all.set(part, isRight));

    return isRight;
  };

  return { fits };
};

/**
 * Finds out which of several shapes a value is, as the library has checked it before. What stands beside a shape excuses a field that the shape does not name, and never proves anything.
 */
export const createFits = (known: Known) => {
  const create = (look: keyof Looks) =>
    createFitting({ known, look, readLooks: () => looks });

  const looks: Looks = {
    surely: create("surely"),
    perhaps: create("perhaps"),
    loosely: create("loosely"),
  };

  return looks;
};
