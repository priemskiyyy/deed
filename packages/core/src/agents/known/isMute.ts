import { SILENT } from "src/agents/known/SILENT";
import type { Library } from "src/types/agents/Library";

/** Whether nobody can ask a library about a value, so that there is nothing but what it has written. */
export const isMute = (library: Library | undefined) =>
  library === undefined || library === SILENT;
