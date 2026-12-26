import { askName } from "src/agents/known/askName";
import { createLookup } from "src/agents/known/createLookup";
import { createSources } from "src/agents/known/createSources";
import type { Knowing } from "src/agents/known/Knowing";
import { lookIntoZod } from "src/agents/known/lookIntoZod";
import { NOTE } from "src/agents/known/NOTE";
import type { ZodDefinition } from "src/agents/known/ZodDefinition";
import type { ZodSchema } from "src/agents/known/ZodSchema";
import { isRecord } from "src/internal/isRecord";
import type { JsonSchema } from "src/types/agents/JsonSchema";

type ZodContext = { zodSchema: ZodSchema; jsonSchema: JsonSchema };

const findChange = createLookup(lookIntoZod);

/** Of a loose record whose names have an expression, Zod writes nothing but that expression. So nobody reads what it writes about names, and Zod is asked about each. */
const noteRecord = (
  jsonSchema: JsonSchema,
  { mode }: ZodDefinition,
  names: JsonSchema,
) => {
  const { patternProperties } = jsonSchema;

  if (isRecord(patternProperties)) {
    const [value] = Object.values(patternProperties);

    delete jsonSchema["patternProperties"];

    jsonSchema["additionalProperties"] = value;
  }

  jsonSchema["propertyNames"] = names;

  if (mode === "loose") {
    jsonSchema[NOTE.loose] = true;
  }
};

/** Has Zod write a schema with the source of each part: https://zod.dev/json-schema#override */
export const knowZod: Knowing = ({ schema, side, write }) => {
  const { note, know } = createSources(side);

  const libraryOptions = {
    /** What an app says about a schema is for a reader. Zod writes it over what it checks. */
    metadata: { get: () => undefined },
    /** It changes what it gets. */
    override: ({ zodSchema, jsonSchema }: ZodContext) => {
      const { def } = zodSchema._zod;

      Object.assign(
        jsonSchema,
        note({ schema: zodSchema, change: findChange(zodSchema) }),
      );

      // A plain object leaves other fields out, and Zod writes that it refuses them.
      if (def.type === "object" && def.catchall === undefined) {
        delete jsonSchema["additionalProperties"];
      }

      const { keyType } = def;

      if (keyType !== undefined) {
        noteRecord(
          jsonSchema,
          def,
          note({ schema: askName(keyType), change: findChange(keyType) }),
        );
      }
    },
  };

  return know(write(schema, libraryOptions));
};
