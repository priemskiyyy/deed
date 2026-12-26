import type { Type } from "arktype";
import { type } from "arktype";
import fc from "fast-check";
import { isRecord } from "src/internal/isRecord";
import { join } from "src/laws/join.fixture";
import * as v from "valibot";
import { z } from "zod";

type Telling = {
  /** Whether the library that is asked takes this value for this part, or took what it was before. */
  takes: (part: Part, value: unknown, was: unknown) => boolean;
  /** Of several shapes that are true, a library keeps the first one. */
  which: "first" | "every";
};

/** A part of a random schema, in the words of three libraries. */
export type Part = {
  /** For whoever reads what went wrong. */
  words: string;
  zod: z.ZodType;
  valibot: v.GenericSchema;
  /** ArkType makes one shape of several, and throws where nothing can be both. So it is made only when somebody asks. */
  arktype: () => Type;
  /** What it takes, and more than it names. */
  values: fc.Arbitrary<unknown>;
  /** A value without the fields that it refuses only because of their names. */
  trim?: (value: unknown) => unknown;
  /** What it names of such a value, that was another one before a library left something out. */
  tell: (value: unknown, telling: Telling, was: unknown) => unknown;
};

/** Zod reads a number out of a name, and asks about that one. */
const NUMBER = "1";

const NAMES = ["a", "b", "c", NUMBER];

/** Some of them look like what somebody else names. */
const SECRETS = fc.constantFrom<unknown>(
  "SECRET",
  "n_SECRET",
  1,
  true,
  { a: "SECRET", b: 1 },
  ["SECRET"],
);

/** Two letters for Zod, and four for Valibot. */
const WAVES = String.fromCodePoint(0x1f44b).repeat(2);

/** Three times 0.3 for Zod, and not for Valibot. */
const THIRDS = 0.9;

/** What proves nothing to somebody who only reads a schema. */
export const DOUBTS: unknown[] = [WAVES, THIRDS];

const SIMPLE = fc.constantFrom<Part>(
  ...["", "n_", "u_"].map((start) => ({
    words: `text(${start})`,
    zod: z.string().startsWith(start),
    valibot: v.pipe(v.string(), v.regex(new RegExp(`^${start}`))),
    arktype: () => type(new RegExp(`^${start}`)),
    values: fc.constantFrom(`${start}1`),
    tell: (value: unknown) => value,
  })),
  ...[3, 100].map((most) => ({
    words: `number(${most})`,
    zod: z.number().max(most),
    valibot: v.pipe(v.number(), v.maxValue(most)),
    arktype: () => type("number").atMost(most),
    values: fc.constantFrom(1, most - 0.5),
    tell: (value: unknown) => value,
  })),
  {
    // Zod and ArkType write no flag.
    words: "text(N_ or n_)",
    zod: z.string().regex(/^N_/i),
    valibot: v.pipe(v.string(), v.regex(/^(?:N|n)_/)),
    arktype: () => type(/^N_/i),
    values: fc.constantFrom("n_1", "N_1"),
    tell: (value: unknown) => value,
  },
  {
    words: "text(3 letters or less)",
    zod: z.string().max(3),
    valibot: v.pipe(v.string(), v.maxLength(3)),
    arktype: () => type("string <= 3"),
    values: fc.constantFrom("n_1", WAVES),
    tell: (value: unknown) => value,
  },
  {
    words: "text(3 letters or more)",
    zod: z.string().min(3),
    valibot: v.pipe(v.string(), v.minLength(3)),
    arktype: () => type("string >= 3"),
    values: fc.constantFrom("n_1", WAVES),
    tell: (value: unknown) => value,
  },
  {
    words: "address",
    zod: z.url(),
    valibot: v.pipe(v.string(), v.url()),
    arktype: () => type("string.url"),
    values: fc.constant("https://a.b"),
    tell: (value: unknown) => value,
  },
  {
    words: "text(not n_1)",
    zod: z.string().refine((text) => text !== "n_1"),
    valibot: v.pipe(v.string(), v.regex(/^(?!n_1$)/)),
    arktype: () => type("string").narrow((text) => text !== "n_1"),
    values: fc.constantFrom("n_1", "u_1"),
    tell: (value: unknown) => value,
  },
  {
    // Zod writes no check sum for an `iban`, and no length for a `base64` beside an expression.
    words: "account",
    zod: z.iban(),
    valibot: v.pipe(v.string(), v.regex(/^DE89/)),
    arktype: () => type("string.creditCard | /^DE89/"),
    values: fc.constantFrom("DE89370400440532013000", "DE90370400440532013000"),
    tell: (value: unknown) => value,
  },
  {
    words: "bytes",
    zod: z.base64().regex(/^n/),
    valibot: v.pipe(v.string(), v.regex(/^n.{2}=?$/), v.length(4)),
    arktype: () => type("string.base64").and(/^n/),
    values: fc.constantFrom("nUI=", "nUI"),
    tell: (value: unknown) => value,
  },
  {
    words: "number(by 0.3)",
    zod: z.number().multipleOf(0.3),
    valibot: v.pipe(v.number(), v.multipleOf(0.3)),
    arktype: () => type("number").narrow((value) => value !== THIRDS),
    values: fc.constantFrom(THIRDS, 0.6),
    tell: (value: unknown) => value,
  },
  {
    words: "flag",
    zod: z.boolean(),
    valibot: v.boolean(),
    arktype: () => type("boolean"),
    values: fc.constant(true),
    tell: (value: unknown) => value,
  },
);

type Named = [name: string, field: { isOptional: boolean; part: Part }][];

const tellNamed =
  (fields: Named): Part["tell"] =>
  (value, telling, was) => {
    if (!isRecord(value)) {
      return value;
    }

    const before = isRecord(was) ? was : {};

    return Object.fromEntries(
      fields.flatMap(([name, { part }]) => {
        if (!Object.hasOwn(value, name)) {
          return [];
        }

        return [[name, part.tell(value[name], telling, before[name])]];
      }),
    );
  };

const listValues = (fields: Named) => {
  const named = Object.fromEntries(fields);

  return fc
    .record(
      Object.fromEntries(
        NAMES.map((name) => [name, named[name]?.part.values ?? SECRETS]),
      ),
      {
        // Valibot joins only objects that are plain.
        noNullPrototype: true,
        requiredKeys: fields.flatMap(([name, { isOptional }]) => {
          if (isOptional) {
            return [];
          }

          return [name];
        }),
      },
    )
    .map((value): unknown => value);
};

const createTrim = (names: string[]) => (value: unknown) => {
  if (!isRecord(value)) {
    return value;
  }

  return Object.fromEntries(
    Object.entries(value).filter(([name]) => names.includes(name)),
  );
};

/** What nobody knows before it runs, ArkType calls `any`. */
const writeType = (written: unknown): Type => type.raw(written);

const nameInArkType = (fields: Named) =>
  Object.fromEntries(
    fields.map(([name, { isOptional, part }]) => [
      isOptional ? `${name}?` : name,
      part.arktype(),
    ]),
  );

const createObject = (fields: Named, { isLoose }: { isLoose: boolean }) => {
  const inZod = fields.map(([name, { isOptional, part }]) => [
    name,
    isOptional ? part.zod.optional() : part.zod,
  ]);

  const inValibot: v.ObjectEntries = Object.fromEntries(
    fields.map(([name, { isOptional, part }]) => [
      name,
      isOptional ? v.optional(part.valibot) : part.valibot,
    ]),
  );

  const words = fields.map(
    ([name, { isOptional, part }]) =>
      `${name}${isOptional ? "?" : ""}: ${part.words}`,
  );

  return {
    words: `${isLoose ? "loose" : "object"}({ ${words.join(", ")} })`,
    zod: isLoose
      ? z.looseObject(Object.fromEntries(inZod))
      : z.object(Object.fromEntries(inZod)),
    valibot: isLoose ? v.looseObject(inValibot) : v.object(inValibot),
    arktype: () => {
      const named = writeType(nameInArkType(fields));

      if (isLoose) {
        return named;
      }

      return named.onUndeclaredKey("reject");
    },
    values: listValues(fields),
    tell: tellNamed(fields),
  };
};

const readName = (name: string) => {
  if (name === NUMBER) {
    return Number(name);
  }

  return name;
};

const nameOneOf = (names: string[]) => new RegExp(`^[${names.join("")}]$`);

/** Without its flag it is right about none of them. */
const nameLoudly = (names: string[]) =>
  new RegExp(`^[${names.join("").toUpperCase()}]$`, "i");

/** Without its flag it takes all the others as well. */
const nameOthersLoudly = (names: string[]) => {
  const others = NAMES.filter((name) => !names.includes(name));
  const digits = names.includes(NUMBER) ? NUMBER : "";

  return new RegExp(
    `^(?:[^\\d${others.join("").toUpperCase()}]|[${digits}])$`,
    "i",
  );
};

/** The ways in which a record can say which names are its own. Only with a list all of them have to be there, and never for ArkType. */
const KEYS = {
  list: {
    zod: (names: string[]) => z.enum(names),
    arktype: (names: string[]) => type(nameOneOf(names)),
  },
  number: {
    zod: (names: string[]) => z.literal(names.map(readName)),
    arktype: (names: string[]) => type(nameOneOf(names)),
  },
  flag: {
    zod: (names: string[]) => z.string().regex(nameLoudly(names)),
    arktype: (names: string[]) => type(nameLoudly(names)),
  },
  "flag of the others": {
    zod: (names: string[]) => z.string().regex(nameOthersLoudly(names)),
    arktype: (names: string[]) => type(nameOthersLoudly(names)),
  },
  check: {
    zod: (names: string[]) => z.string().refine((name) => names.includes(name)),
    arktype: (names: string[]) =>
      type("string").narrow((name) => names.includes(name)),
  },
  length: {
    zod: (names: string[]) => z.string().regex(nameOneOf(names)).max(1),
    arktype: (names: string[]) => type(nameOneOf(names)).and("string < 2"),
  },
};

type Keys = keyof typeof KEYS;

type RecordOptions = { keys: Keys; isLoose: boolean };

/** For Zod a record of certain names. A loose one lets others through and says nothing about them. */
const createRecord = (
  names: string[],
  part: Part,
  { keys, isLoose }: RecordOptions,
): Part => {
  const isOptional = keys !== "list" && keys !== "number";
  const fields: Named = names.map((name) => [name, { isOptional, part }]);
  const inZod = KEYS[keys].zod(names);

  const inValibot = Object.fromEntries(
    names.map((name) => [
      name,
      isOptional ? v.optional(part.valibot) : part.valibot,
    ]),
  );

  const trim = createTrim(names);

  return {
    words: `record(${names.join(" | ")} ${isLoose ? "loosely" : "strictly"} by ${keys}, ${part.words})`,
    zod: isLoose ? z.looseRecord(inZod, part.zod) : z.record(inZod, part.zod),
    valibot: isLoose ? v.looseObject(inValibot) : v.strictObject(inValibot),
    arktype: () => {
      const record = type.Record(KEYS[keys].arktype(names), part.arktype());

      if (isLoose) {
        return record;
      }

      return record.onUndeclaredKey("reject");
    },
    // Only somebody beside a strict one can bring more.
    values: isLoose ? listValues(fields) : listValues(fields).map(trim),
    ...(!isLoose && { trim }),
    tell: tellNamed(fields),
  };
};

/** An object that says something about all that it does not name. */
const createOpen = (fields: Named, rest: Part): Part => {
  const { words, zod, valibot } = createObject(fields, { isLoose: false });
  const own = Object.fromEntries(fields);
  const names = Object.keys(own);

  const nameEvery = (others: string[]) =>
    Array.from(new Set([...names, ...others]), (name): Named[number] => [
      name,
      own[name] ?? { isOptional: true, part: rest },
    ]);

  return {
    words: `${words} or else ${rest.words}`,
    zod: zod.catchall(rest.zod),
    valibot: v.objectWithRest(valibot.entries, rest.valibot),
    arktype: () =>
      writeType({
        ...nameInArkType(fields),
        [`[/^(?![${names.join("")}]$)/]`]: rest.arktype(),
      }),
    values: listValues(nameEvery(NAMES)),
    // A list beside an object may have left names here, such as `0`.
    tell: (value, telling, was) => {
      const others = isRecord(value) ? Object.keys(value) : [];

      return tellNamed(nameEvery(others))(value, telling, was);
    },
  };
};

const createList = (part: Part): Part => ({
  words: `list(${part.words})`,
  zod: z.array(part.zod),
  valibot: v.array(part.valibot),
  arktype: () => part.arktype().array(),
  values: fc.array(part.values, { maxLength: 2 }),
  tell: (value, telling, was) => {
    if (!Array.isArray(value)) {
      return value;
    }

    const before: unknown[] = Array.isArray(was) ? was : [];

    return value.map((item: unknown, index) =>
      part.tell(item, telling, before[index]),
    );
  },
});

/** The types of Zod want to know whether there is a first one. */
const createZodTuple = ([first, ...others]: Part[], rest: Part | null) => {
  if (first === undefined) {
    return z.array(rest?.zod ?? z.never());
  }

  const start: [z.ZodType, ...z.ZodType[]] = [
    first.zod,
    ...others.map(({ zod }) => zod),
  ];

  if (rest === null) {
    return z.tuple(start);
  }

  return z.tuple(start, rest.zod);
};

/** Without a rest Valibot lets whatever follows through, and says nothing about it. The other two take nothing more. */
const createTuple = (parts: Part[], rest: Part | null): Part => {
  const inValibot = parts.map(({ valibot }) => valibot);

  return {
    words: `tuple(${parts.map(({ words }) => words).join(", ")}; ${rest?.words ?? "whatever"})`,
    zod: createZodTuple(parts, rest),
    valibot:
      rest === null
        ? v.looseTuple(inValibot)
        : v.tupleWithRest(inValibot, rest.valibot),
    arktype: () => {
      const start = parts.map((part) => part.arktype());

      if (rest === null) {
        return writeType(start);
      }

      return writeType([...start, "...", rest.arktype().array()]);
    },
    values: fc
      .tuple(
        fc.tuple(...parts.map(({ values }) => values)),
        fc.array(rest?.values ?? SECRETS, { maxLength: 2 }),
      )
      .map(([start, more]): unknown => [...start, ...more]),
    tell: (value, telling, was) => {
      if (!Array.isArray(value)) {
        return value;
      }

      const before: unknown[] = Array.isArray(was) ? was : [];

      return value.flatMap((item: unknown, index) => {
        const part = parts[index] ?? rest;

        if (part === null) {
          return [];
        }

        return [part.tell(item, telling, before[index])];
      });
    },
  };
};

/** Where only one may be true, Zod refuses what two of them take. */
const createEither = (
  parts: Part[],
  { isOnlyOne }: { isOnlyOne: boolean },
): Part => ({
  words: `${isOnlyOne ? "one" : "either"}(${parts.map(({ words }) => words).join(", ")})`,
  zod: isOnlyOne
    ? z.xor(parts.map(({ zod }) => zod))
    : z.union(parts.map(({ zod }) => zod)),
  valibot: v.union(parts.map(({ valibot }) => valibot)),
  arktype: () => type.or(...parts.map((part) => part.arktype())),
  values: fc.oneof(...parts.map(({ values }) => values)),
  tell: (value, telling, was) => {
    const all = parts.filter((part) => telling.takes(part, value, was));

    return all
      .slice(0, telling.which === "first" ? 1 : all.length)
      .reduce<unknown>(
        (told, part) => join(told, part.tell(value, telling, was)),
        undefined,
      );
  },
});

/** Zod forgives a strict record a field that somebody beside it names. */
const forgive = (telling: Telling): Telling => ({
  ...telling,
  takes: (part, value, was) => {
    const { trim } = part;

    if (telling.takes(part, value, was)) {
      return true;
    }

    return (
      telling.which === "every" &&
      trim !== undefined &&
      telling.takes(part, trim(value), trim(was))
    );
  },
});

/** Without a description Zod writes two objects as one. */
const createBoth = (
  one: Part,
  other: Part,
  { isDescribed }: { isDescribed: boolean },
): Part => ({
  words: `both(${one.words}, ${other.words}${isDescribed ? ", described" : ""})`,
  zod: isDescribed
    ? one.zod.describe("one").and(other.zod.describe("other"))
    : one.zod.and(other.zod),
  valibot: v.intersect([one.valibot, other.valibot]),
  arktype: () => one.arktype().and(other.arktype()),
  values: fc
    .tuple(one.values, other.values)
    .map(([first, second]) => join(second, first)),
  tell: (value, telling, was) => {
    const forgiving = forgive(telling);

    return join(
      one.tell(value, forgiving, was),
      other.tell(value, forgiving, was),
    );
  },
});

/** One says something about the rest, and the other one lets it through. Of that Zod writes only the first. */
const joinAnything = (part: Part): Part => ({
  ...createBoth(part, createObject([], { isLoose: true }), {
    isDescribed: false,
  }),
  // The values of the other one would nearly always be wrong for this one.
  values: part.values,
});

const createFields = (inside: fc.Arbitrary<Part>) =>
  fc
    .dictionary(
      fc.constantFrom(...NAMES),
      fc.record({ isOptional: fc.boolean(), part: inside }),
      { minKeys: 1, maxKeys: 3 },
    )
    .map((fields): Named => Object.entries(fields));

const createOpens = (inside: fc.Arbitrary<Part>) =>
  fc
    .tuple(createFields(inside), inside)
    .map(([fields, rest]) => createOpen(fields, rest));

const SOME_NAMES = fc.subarray(NAMES, { minLength: 1, maxLength: 2 });

const RECORD_OPTIONS = fc.record<RecordOptions>({
  keys: fc.constantFrom(
    "list",
    "number",
    "flag",
    "flag of the others",
    "check",
    "length",
  ),
  isLoose: fc.boolean(),
});

const createObjects = (inside: fc.Arbitrary<Part>) =>
  fc.oneof(
    {
      weight: 4,
      arbitrary: fc
        .tuple(fc.boolean(), createFields(inside))
        .map(([isLoose, fields]) => createObject(fields, { isLoose })),
    },
    { weight: 1, arbitrary: createOpens(inside) },
    {
      weight: 1,
      arbitrary: fc
        .tuple(SOME_NAMES, inside, RECORD_OPTIONS)
        .map(([names, part, options]) => createRecord(names, part, options)),
    },
  );

/** ArkType closes an object as a whole. A part that is closed alone refuses what the other one names. */
const closeInArkType = (part: Part): Part => ({
  ...part,
  words: `closed(${part.words})`,
  arktype: () => type("object").and(part.arktype()).onUndeclaredKey("reject"),
});

const nameSome = (names: string[], part: Part): Named =>
  names.map((name) => [name, { isOptional: false, part }]);

/** A record and an object that know the same thing, and the record names more of it. Nobody but the library knows which names the record takes. */
const createRivals = (inside: fc.Arbitrary<Part>) =>
  fc
    .record({
      names: SOME_NAMES,
      others: SOME_NAMES,
      known: inside,
      more: inside,
      options: RECORD_OPTIONS,
      isLoose: fc.boolean(),
    })
    .chain(({ names, others, known, more, options, isLoose }) => {
      const few = nameSome(["a"], known);
      const inObject = createObject(few, { isLoose: true });

      const inRecord = createObject([...few, ...nameSome(["b"], more)], {
        isLoose: true,
      });

      const createPair = (
        record: RecordOptions,
        object: { isLoose: boolean },
      ) => ({
        ...createBoth(
          createRecord(names, inRecord, record),
          createObject(nameSome(others, inObject), object),
          { isDescribed: false },
        ),
        values: fc.record(
          Object.fromEntries(
            [...names, ...others].map((name) => [name, inRecord.values]),
          ),
        ),
      });

      const open = createPair({ ...options, isLoose: true }, { isLoose: true });

      return fc.constantFrom(
        createPair(options, { isLoose }),
        closeInArkType(open),
      );
    });

const createParts = (depth: number): fc.Arbitrary<Part> => {
  if (depth === 0) {
    return SIMPLE;
  }

  const inside = createParts(depth - 1);
  const objects = createObjects(inside);

  const lists = fc.oneof(
    inside.map(createList),
    fc
      .tuple(
        fc.array(inside, { maxLength: 2 }),
        fc.option(inside, { nil: null }),
      )
      .map(([parts, rest]) => createTuple(parts, rest)),
  );

  const eithers = fc
    .tuple(
      fc.array(fc.oneof({ weight: 5, arbitrary: objects }, lists), {
        minLength: 2,
        maxLength: 3,
      }),
      fc.nat(3),
    )
    .map(([parts, chance]) => createEither(parts, { isOnlyOne: chance === 0 }));

  const some = fc.oneof(objects, eithers);

  return fc.oneof(
    { weight: 1, arbitrary: SIMPLE },
    { weight: 2, arbitrary: objects },
    { weight: 3, arbitrary: eithers },
    { weight: 1, arbitrary: lists },
    { weight: 1, arbitrary: createOpens(inside).map(joinAnything) },
    { weight: 1, arbitrary: createRivals(inside) },
    {
      weight: 3,
      arbitrary: fc
        .tuple(some, some, fc.boolean())
        .map(([one, other, isDescribed]) =>
          createBoth(one, other, { isDescribed }),
        ),
    },
  );
};

/** A schema that goes a few steps down, and a value for it. */
export const PARTS = createParts(3).chain((part) =>
  part.values.map((value) => ({
    part,
    value,
    // Without this a test that fails shows the insides of both libraries.
    [fc.toStringMethod]: () => `${part.words} with ${JSON.stringify(value)}`,
  })),
);
