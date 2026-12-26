import type { Outline } from "@priemskiyyy/deed/testing";
import { CommandError } from "src/internal/CommandError";
import { isRecord } from "src/internal/isRecord";
import { toMessage } from "src/internal/toMessage";

const KINDS = ["read", "change", "final"];

const isLine = (value: unknown) =>
  isRecord(value) &&
  KINDS.some((kind) => kind === value["kind"]) &&
  (value["agents"] === undefined || isRecord(value["agents"]));

const isOutline = (value: unknown): value is Outline =>
  isRecord(value) && Object.values(value).every(isLine);

const parse = (text: string): unknown => {
  try {
    const value: unknown = JSON.parse(text);

    return value;
  } catch (error) {
    throw new CommandError(`deed.lock.json is no JSON: ${toMessage(error)}`, {
      cause: error,
    });
  }
};

/** What the lock says, or `null` when there is none. */
export const readLock = (text: string | null) => {
  if (text === null) {
    return null;
  }

  const value = parse(text);

  if (!isOutline(value)) {
    throw new CommandError(
      "deed.lock.json is not what `deed lock` writes. Delete it, and run `deed lock`.",
    );
  }

  return value;
};
