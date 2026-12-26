import { fingerprint } from "src/rules/fingerprint";

/** A text that is the same for the same value, or `null` for one that goes down too deep. Then nobody can say that it is the same. */
export const nameValue = (value: unknown) => {
  try {
    return fingerprint(value);
  } catch {
    return null;
  }
};
