import type { Actions } from "src/types/Actions";
import type { Do } from "src/types/Do";
import type { Entry } from "src/types/Entry";
import type { AnyHandle } from "src/types/internal/AnyHandle";

/** Everything that can be called, in the groups of the list. */
export function createHandles<All extends Actions>(
  actions: All,
  entries: Map<string, Entry>,
  create: (entry: Entry) => AnyHandle,
): Do<All>;

export function createHandles(
  actions: Actions,
  entries: Map<string, Entry>,
  create: (entry: Entry) => AnyHandle,
): unknown {
  return Object.fromEntries(
    Object.keys(actions).map((group) => [
      group,
      Object.fromEntries(
        Array.from(entries.values()).flatMap((entry) => {
          if (entry.group !== group) {
            return [];
          }

          return [[entry.id.slice(group.length + 1), create(entry)]];
        }),
      ),
    ]),
  );
}
