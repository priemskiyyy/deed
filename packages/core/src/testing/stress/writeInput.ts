import { fingerprint } from "src/rules/fingerprint";

/** An input as somebody would write it in the story. */
export const writeInput = (input: object) => {
  try {
    return JSON.stringify(input);
  } catch {
    // A circle, or a number that JSON does not know.
    return fingerprint(input);
  }
};
