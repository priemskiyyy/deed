import { nameValue } from "src/rules/nameValue";
import type { Entry } from "src/types/Entry";
import type { Read } from "src/types/internal/Read";

/**
 * What a run goes by, so that the same thing is not done twice. By what came, because a schema may make something new of it each time. And by what the schema made of it, because a default may be written out or left out.
 */
export const nameRun = ({ id }: Entry, input: unknown, read: Read) => {
  if (read.status !== "right") {
    return [];
  }

  const describe = (how: string, value: unknown) => {
    const name = nameValue(value);

    if (name === null) {
      return [];
    }

    return [`${id} ${how} ${name}`];
  };

  return [...describe("from", input), ...describe("for", read.value)];
};
