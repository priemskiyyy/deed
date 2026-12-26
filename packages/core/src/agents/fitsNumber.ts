import { readNumber } from "src/agents/readNumber";
import type { JsonSchema } from "src/types/agents/JsonSchema";

/** 0.3 is three times 0.1 for everybody except a computer. Valibot asks the computer, so it is no proof. */
const isMultiple = (
  value: number,
  step: unknown,
  { isSure }: { isSure: boolean },
) => {
  if (typeof step !== "number" || value % step === 0) {
    return true;
  }

  return (
    !isSure &&
    !(Number.isInteger(value) && Number.isInteger(step)) &&
    Number.isInteger(Number.parseFloat((value / step).toPrecision(15)))
  );
};

export const fitsNumber = (
  value: number,
  part: JsonSchema,
  look: { isSure: boolean },
) => {
  const { minimum, maximum, exclusiveMinimum, exclusiveMaximum } = part;

  return (
    value >= readNumber(minimum, -Infinity) &&
    value <= readNumber(maximum, Infinity) &&
    value > readNumber(exclusiveMinimum, -Infinity) &&
    value < readNumber(exclusiveMaximum, Infinity) &&
    isMultiple(value, part["multipleOf"], look)
  );
};
