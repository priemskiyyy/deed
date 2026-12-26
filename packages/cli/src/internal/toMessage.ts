import { CommandError } from "src/internal/CommandError";

/** What went wrong, with whatever caused it. `fetch` and databases say only that they failed. */
export const toMessage = (error: unknown): string => {
  if (!(error instanceof Error)) {
    return String(error);
  }

  // A command has said its own causes already.
  if (error instanceof CommandError || !(error.cause instanceof Error)) {
    return error.message;
  }

  return `${error.message}: ${toMessage(error.cause)}`;
};
