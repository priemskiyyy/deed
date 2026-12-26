import { NOTE } from "src/agents/known/NOTE";
import { readParts } from "src/agents/readParts";
import { isRecord } from "src/internal/isRecord";
import { nameValue } from "src/rules/nameValue";
import type { JsonSchema } from "src/types/agents/JsonSchema";

const NOTES = Object.values(NOTE);

/** What an app has written itself stays as it is, with the notes beside it. Everywhere else the library has said more when somebody asked. */
const choose = (written: JsonSchema, asked: JsonSchema): JsonSchema => {
  if (asked[NOTE.untold] !== true) {
    return asked;
  }

  const notes = Object.entries(asked).filter(([name]) => NOTES.includes(name));

  return { ...written, ...Object.fromEntries<unknown>(notes) };
};

const learnPart = (part: unknown, written: unknown, asked: unknown) => {
  if (Array.isArray(part)) {
    const [before, after] = [readParts(written), readParts(asked)];

    return part.map((one: unknown, index): unknown =>
      learnPart(one, before[index], after[index]),
    );
  }

  if (!isRecord(part)) {
    return part;
  }

  // Only one of them says this, or an app does. There may be records in it all the same.
  if (!isRecord(written) || !isRecord(asked)) {
    return learn(part, part);
  }

  return learn(written, asked);
};

const readRecords = (part: JsonSchema) =>
  readParts(part[NOTE.records]).filter(isRecord);

/** The record for the same names, as it was written before somebody asked. */
const findWritten = (written: JsonSchema, { propertyNames }: JsonSchema) => {
  const names = nameValue(propertyNames);

  return readRecords(written).find(
    (one) => nameValue(one["propertyNames"]) === names,
  );
};

/** Puts together what the library has written and what it says when somebody asks. An app may have said how to write a date, and asking for more leaves that out. */
export const learn = (written: JsonSchema, asked: JsonSchema): JsonSchema => {
  const chosen = choose(written, asked);
  const { [NOTE.records]: records, ...own } = chosen;

  const learned: JsonSchema = Object.fromEntries<unknown>(
    Object.entries(own).map(([name, part]) => [
      name,
      learnPart(part, written[name], asked[name]),
    ]),
  );

  if (records === undefined) {
    return learned;
  }

  const { $defs, ...named } = learned;

  const others = readRecords(chosen).map((one) =>
    learnPart(one, findWritten(written, one), one),
  );

  // Whoever refers to one of the definitions looks for them at the top.
  return { $defs, allOf: [named, ...others] };
};
