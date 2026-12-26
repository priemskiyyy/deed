import { isAlike } from "src/internal/isAlike";
import { isRecord } from "src/internal/isRecord";
import type { Found } from "src/types/agents/Found";

/** What an object or a list was before it became JSON, with its fields as they were. `undefined` where JSON has made it of something else. */
export const findOrigin = ({ json, was }: Found) => {
  if (!isRecord(json) || !isRecord(was) || !isAlike(json, was)) {
    return undefined;
  }

  return was;
};
