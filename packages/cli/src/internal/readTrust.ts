import type { Trust } from "@priemskiyyy/deed/agents";
import { CommandError } from "src/internal/CommandError";

const TRUST = new Map<string, Trust>(
  Object.entries({ read: "read", ask: "ask", free: "free" } satisfies {
    [Name in Trust]: Name;
  }),
);

export const readTrust = (word = "ask") => {
  const trust = TRUST.get(word);

  if (trust === undefined) {
    throw new CommandError(
      `there is no trust "${word}". There is ${Array.from(TRUST.keys()).join(", ")}.`,
    );
  }

  return trust;
};
