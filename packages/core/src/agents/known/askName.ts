import type { ZodSchema } from "src/agents/known/ZodSchema";
import type { Schema } from "src/types/Schema";

/** Asks for a name of a record as Zod does, which reads a number out of a text that it has refused. */
export const askName = ({ "~standard": standard }: ZodSchema): Schema => ({
  "~standard": {
    ...standard,
    validate: (name) => {
      const answer = standard.validate(name);
      const number = Number(name);

      if (
        answer instanceof Promise ||
        answer.issues === undefined ||
        String(number) !== name
      ) {
        return answer;
      }

      const other = standard.validate(number);

      if (other instanceof Promise || other.issues !== undefined) {
        return other;
      }

      return { value: name };
    },
  },
});
