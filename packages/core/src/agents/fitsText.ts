import { isAddress } from "src/agents/isAddress";
import { readNumber } from "src/agents/readNumber";
import { readPattern } from "src/agents/readPattern";
import type { JsonSchema } from "src/types/agents/JsonSchema";

/** Beside these ArkType writes the expression that it asks. Beside any other format it may be for something else. */
const WITH_PATTERN = ["email", "ipv4", "ipv6", "uuid"];

/** Whether a part says what a text is, and not how somebody finds out. For ArkType an address may have to be JSON as well. */
const isUnread = ({
  format,
  contentEncoding,
  contentMediaType,
  pattern,
}: JsonSchema) =>
  contentMediaType !== undefined ||
  (contentEncoding !== undefined && pattern === undefined) ||
  (format !== undefined &&
    (pattern === undefined || !WITH_PATTERN.some((one) => one === format)));

const mayBeAddress = (value: string, part: JsonSchema) =>
  part["format"] !== "uri" || isAddress(value);

export const fitsText = (
  value: string,
  part: JsonSchema,
  { isSure }: { isSure: boolean },
) => {
  if (isSure && isUnread(part)) {
    return false;
  }

  const { pattern } = part;

  // An emoji is one letter or two for Zod, and two for Valibot and ArkType. A proof holds for all of them.
  const letters = Array.from(value).length;

  const [least, most] = isSure
    ? [letters, value.length]
    : [value.length, letters];

  return (
    least >= readNumber(part["minLength"], 0) &&
    most <= readNumber(part["maxLength"], Infinity) &&
    mayBeAddress(value, part) &&
    (typeof pattern !== "string" || readPattern(pattern)?.test(value) === true)
  );
};
