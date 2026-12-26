import { isLooking } from "src/agents/known/isLooking";
import { isValibot } from "src/agents/known/isValibot";
import { listSchemas } from "src/agents/known/listSchemas";
import type { Seen } from "src/agents/known/Seen";
import type { ValibotSchema } from "src/agents/known/ValibotSchema";
import type { ValibotStep } from "src/agents/known/ValibotStep";
import { listEntries } from "src/rules/listEntries";

type Getter = NonNullable<ValibotSchema["getter"]>;

const lazies = new WeakMap<Getter, ValibotSchema[]>();

/** What a `lazy` stands for. It may make a new one each time. */
const listLazy = (getter: Getter) => {
  const known = lazies.get(getter) ?? [getter(undefined)];

  lazies.set(getter, known);

  return known;
};

/** They have nothing in them that they could leave out. Those of a later version are not among them. */
const WHOLE = [
  "any",
  "bigint",
  "boolean",
  "date",
  "enum",
  "literal",
  "number",
  "picklist",
  "string",
  "unknown",
];

/** What comes out of a `pipe` has come out of the last schema in it, and may not go into the first one again. */
const lookIntoPipe = (pipe: ValibotStep[]): Seen<ValibotSchema> => {
  const schemas = pipe.filter(isValibot);
  const isSame = schemas.slice(1).every(({ type }) => WHOLE.includes(type));

  if (isSame && pipe.every(isLooking)) {
    return { own: [], around: schemas, inside: [] };
  }

  const last = pipe.map(isValibot).lastIndexOf(true);
  const isLast = pipe.slice(last).every(isLooking);

  return {
    own: [isLast ? "inside" : "any"],
    around: schemas.slice(-1),
    inside: [],
  };
};

const lookIntoLazy = (getter: Getter): Seen<ValibotSchema> => {
  // It wants to see the value first, so nobody knows which one it is.
  if (getter.length > 0) {
    return { own: ["any"], around: [], inside: [] };
  }

  return { own: [], around: listLazy(getter), inside: [] };
};

const lookIntoOne = (schema: ValibotSchema): Seen<ValibotSchema> => {
  const { pipe, getter, wrapped } = schema;

  if (pipe !== undefined) {
    return lookIntoPipe(pipe);
  }

  if (getter !== undefined) {
    return lookIntoLazy(getter);
  }

  return {
    own: schema.default === undefined ? [] : ["filled"],
    around: listSchemas(wrapped, isValibot),
    inside: listEntries(schema).flatMap(([name, value]) => {
      if (name === "wrapped") {
        return [];
      }

      return listSchemas(value, isValibot);
    }),
  };
};

/** Looks into a schema of Valibot, which says of each action whether it checks or changes: https://valibot.dev/guides/mental-model */
export const lookIntoValibot = (schema: ValibotSchema): Seen<ValibotSchema> => {
  const { own, ...others } = lookIntoOne(schema);

  if (!("fallback" in schema)) {
    return { own, ...others };
  }

  return { own: [...own, "filled"], ...others };
};
