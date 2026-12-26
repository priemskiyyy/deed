import { isRecord } from "src/internal/isRecord";

const decode = (step: string) => {
  try {
    return decodeURIComponent(step);
  } catch {
    // A name such as "100 %", as it is.
    return step;
  }
};

/** Zod writes a name as it is, and the standard wants it as in an address. */
const listNames = (step: string) =>
  [step, decode(step)].map((name) =>
    name.replaceAll("~1", "/").replaceAll("~0", "~"),
  );

/** What a `$ref` of a JSON Schema means: `#`, or `#/$defs/note`. */
export const findPart = (root: unknown, ref: unknown) => {
  // `#note` is an anchor, and no library writes one.
  if (typeof ref !== "string" || !/^#(?:\/|$)/.test(ref)) {
    return undefined;
  }

  const steps = ref.slice(1).split("/").slice(1);

  return steps.reduce<unknown>((part, step) => {
    if (!isRecord(part)) {
      return undefined;
    }

    const name = listNames(step).find((one) => Object.hasOwn(part, one));

    if (name === undefined) {
      return undefined;
    }

    return part[name];
  }, root);
};
