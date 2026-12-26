import { isAlike } from "src/internal/isAlike";
import { isPlain } from "src/internal/isPlain";
import { isRecord } from "src/internal/isRecord";

/** Whether a library has left a value as it was. It may have left out what its schema does not name. */
export const isKept = (before: unknown, after: unknown): boolean => {
  if (Object.is(before, after)) {
    return true;
  }

  if (!isRecord(before) || !isRecord(after) || !isAlike(before, after)) {
    return false;
  }

  if (Array.isArray(before) && Array.isArray(after)) {
    return (
      before.length === after.length &&
      after.every((one: unknown, index) => isKept(before[index], one))
    );
  }

  return (
    isPlain(after) &&
    Object.entries(after).every(([name, one]) => isKept(before[name], one))
  );
};
