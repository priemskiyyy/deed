import { useSyncExternalStore } from "react";
import { useProvided } from "src/hooks/internal/useProvided";
import type { RegisteredDeed } from "src/types/RegisteredDeed";

/** Nobody did anything on a server yet. */
const findNothing = () => null;

/**
 * Gives the last thing that can be taken back, or `null`. Also what an agent did.
 *
 * @example
 * ```tsx
 * const last = useUndo();
 *
 * return last && <Button onPress={last.undo}>{`Undo: ${last.title}`}</Button>;
 * ```
 */
export const useUndo = (): ReturnType<RegisteredDeed["last"]> => {
  const { subscribe, last } = useProvided("useUndo()");

  return useSyncExternalStore(subscribe, last, findNothing);
};
