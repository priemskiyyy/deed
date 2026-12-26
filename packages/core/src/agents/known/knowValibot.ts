import { createLookup } from "src/agents/known/createLookup";
import { createSources } from "src/agents/known/createSources";
import { isLooking } from "src/agents/known/isLooking";
import { isValibot } from "src/agents/known/isValibot";
import type { Knowing } from "src/agents/known/Knowing";
import { learn } from "src/agents/known/learn";
import { lookIntoValibot } from "src/agents/known/lookIntoValibot";
import { NOTE } from "src/agents/known/NOTE";
import type { ValibotSchema } from "src/agents/known/ValibotSchema";
import type { ValibotStep } from "src/agents/known/ValibotStep";
import { isRecord } from "src/internal/isRecord";
import type { JsonSchema } from "src/types/agents/JsonSchema";

type ValibotContext = {
  valibotSchema: ValibotSchema;
  jsonSchema: JsonSchema;
  /** Why Valibot cannot write this one. The app may have written it itself. */
  errors?: unknown;
};

/** They refuse a field that is not their own, whatever stands beside them in an `intersect`. */
const CLOSED = ["record", "strict_object"];

/** What each keyword was written from. */
const SOURCES: { [keyword: string]: (schema: ValibotSchema) => unknown } = {
  additionalProperties: ({ value, rest }) => value ?? rest,
  allOf: ({ options }) => options,
  anyOf: ({ options }) => options,
  items: ({ item, rest }) => item ?? rest,
  oneOf: ({ options }) => options,
  prefixItems: ({ items }) => items,
  properties: ({ entries }) => entries,
  propertyNames: ({ key }) => key,
};

const findChange = createLookup(lookIntoValibot);

/** Has Valibot write a schema with the source of each part: https://github.com/open-circle/valibot/tree/main/packages/to-json-schema */
export const knowValibot: Knowing = ({ schema, side, write }) => {
  const { note, know } = createSources(side);

  /** Valibot shows the outermost one last, and without what follows in its `pipe`. */
  const outermost: { schema?: ValibotSchema; actions: ValibotStep[] } = {
    actions: [],
  };

  /** Only whoever is around a schema sees all of it, with its `pipe`. */
  const addNotes = (inside: unknown, source: unknown): unknown => {
    if (!isRecord(inside) || !isRecord(source)) {
      return inside;
    }

    if (isValibot(source)) {
      return {
        ...inside,
        ...note({ schema: source, change: findChange(source) }),
      };
    }

    if (Array.isArray(inside)) {
      return inside.map((one: unknown, index) => addNotes(one, source[index]));
    }

    return Object.fromEntries<unknown>(
      Object.entries(inside).map(([name, one]) => [
        name,
        addNotes(one, source[name]),
      ]),
    );
  };

  const overrideSchema = ({
    valibotSchema,
    jsonSchema,
    errors,
  }: ValibotContext): JsonSchema => {
    outermost.schema = valibotSchema;
    outermost.actions = [];

    return {
      ...Object.fromEntries<unknown>(
        Object.entries(jsonSchema).map(([keyword, inside]) => [
          keyword,
          addNotes(inside, SOURCES[keyword]?.(valibotSchema)),
        ]),
      ),
      [NOTE.closed]: CLOSED.includes(valibotSchema.type),
      [NOTE.untold]: errors !== undefined,
    };
  };

  const overrideAction = ({
    valibotAction,
  }: {
    valibotAction: ValibotStep;
  }) => {
    outermost.actions.push(valibotAction);
  };

  const noteOutermost = () => {
    const { schema: last, actions } = outermost;

    if (last === undefined) {
      return {};
    }

    const change = actions.every(isLooking) ? findChange(last) : "any";

    // Nobody knows what came before the last one.
    return note({ schema, change: change === "none" ? "inside" : change });
  };

  const root = learn(
    write(schema),
    write(schema, { overrideSchema, overrideAction }),
  );

  return know({ ...root, ...noteOutermost() });
};
