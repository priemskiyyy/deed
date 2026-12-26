import { DeedError } from "src/DeedError";
import { report } from "src/internal/report";
import type { AnyDeed } from "src/types/AnyDeed";

const reported = new WeakMap<object, Set<string>>();

/** Tells once for each Deed that no agent sees an action, and not again at each click. */
export const reportOnce = (deed: AnyDeed, id: string, cause: unknown) => {
  const ids = reported.get(deed) ?? new Set();

  reported.set(deed, ids);

  if (ids.has(id)) {
    return;
  }

  ids.add(id);
  report(
    deed.options,
    new DeedError({
      code: "NOT_TELLABLE",
      message: `"${id}" has a schema that cannot be written as JSON Schema, so no agent sees it.`,
      cause,
    }),
  );
};
