import { followRef } from "src/agents/followRef";
import { askSchema } from "src/agents/known/askSchema";
import { learn } from "src/agents/known/learn";
import { nameRecords } from "src/agents/known/nameRecords";
import { NOTE } from "src/agents/known/NOTE";
import { SILENT } from "src/agents/known/SILENT";
import { listInside } from "src/agents/listInside";
import { mapParts } from "src/agents/mapParts";
import type { Change } from "src/types/agents/Change";
import type { JsonSchema } from "src/types/agents/JsonSchema";
import type { Known } from "src/types/agents/Known";
import type { Side } from "src/types/agents/Side";
import type { Schema } from "src/types/Schema";

type Source = { schema: Schema; change: Change };

/** From nothing at all up to anything. */
const CHANGES: Change[] = ["none", "inside", "filled", "any"];

const isMore = (one: Change, other: Change) =>
  CHANGES.indexOf(one) > CHANGES.indexOf(other);

/** Remembers which schema a part was written from. By its number, because Zod copies its JSON Schema as JSON. */
export const createSources = (side: Side) => {
  const sources: Source[] = [];

  const find = ({ [NOTE.source]: number }: JsonSchema) => {
    if (typeof number !== "number") {
      return undefined;
    }

    return sources[number];
  };

  const collectChanges = (root: JsonSchema) => {
    const changes = new Map<JsonSchema, Change>();

    /** Whoever puts something else in the place of a value does so with all that is in it. */
    const visit = (part: JsonSchema, above: Change) => {
      const { change: own = above } = find(part) ?? {};
      const change = isMore(above, own) ? above : own;
      const known = changes.get(part);

      // Whoever refers to it as well may have done more to it.
      if (known !== undefined && !isMore(change, known)) {
        return;
      }

      changes.set(part, change);

      const { $ref, propertyNames } = part;

      if ($ref !== undefined) {
        visit(followRef($ref, root), change);
      }

      for (const one of listInside(part)) {
        // A record would refuse a name that somebody has put there afterwards, and says so.
        const isAsItWas = change === "inside" || one === propertyNames;

        visit(one, isAsItWas ? "none" : change);
      }
    };

    visit(root, "none");

    return changes;
  };

  return {
    /** The note for a part. What goes in has not been changed by anybody yet. */
    note: ({ schema, change }: Source) => {
      const own = side === "input" ? "none" : change;

      return { [NOTE.source]: sources.push({ schema, change: own }) - 1 };
    },
    know: (root: JsonSchema): Known => {
      // An app that writes the JSON Schema itself may ask no library. Then nobody knows how an expression in it is read.
      if (sources.length === 0) {
        const named = mapParts(root, nameRecords);

        return { root: learn(named, named), library: SILENT };
      }

      const changes = collectChanges(root);
      const findChange = (part: JsonSchema) => changes.get(part) ?? "any";

      return {
        root,
        library: {
          findChange,
          ask: (part, value) => {
            const source = find(part);

            if (source === undefined) {
              return "unclear";
            }

            const answer = askSchema(source.schema, value);

            // Whoever makes a number of a text refuses that number.
            if (answer === "refuses" && findChange(part) !== "none") {
              return "unclear";
            }

            return answer;
          },
        },
      };
    },
  };
};
