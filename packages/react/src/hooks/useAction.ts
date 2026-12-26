import type { Given, Handle, LookOf, PartOf } from "@priemskiyyy/deed";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { useKept } from "src/hooks/internal/useKept";
import { useProvided } from "src/hooks/internal/useProvided";
import type { ButtonOf } from "src/types/ButtonOf";
import { createKeeper } from "src/utils/createKeeper";
import { findHandle } from "src/utils/findHandle";
import { isSameObject } from "src/utils/isSameObject";

/**
 * Gives everything that a button needs. What is selected fills what you leave out. Of a hundred rows, only those render that say something else.
 *
 * @example
 * ```tsx
 * const { title, state, isRunning, run } = useAction(notes.archive, { note });
 *
 * return (
 *   <Button onPress={run} isDisabled={state !== "ready"} isPending={isRunning}>
 *     {title}
 *   </Button>
 * );
 * ```
 */
export const useAction = <One>(
  handle: Handle<One>,
  input: PartOf<Given<One>> = {},
): ButtonOf<One> => {
  const deed = useProvided("useAction()");
  const own = findHandle(deed, handle);
  const kept = useKept(input);

  const look = useMemo(() => {
    const keep = createKeeper<LookOf<One>>(isSameObject);

    return () => keep(own.look(kept));
  }, [own, kept]);

  // Without the event of a click, which is no name for whoever wants it.
  const run = useCallback(() => own.press(kept), [own, kept]);

  return { ...useSyncExternalStore(deed.subscribe, look, look), run };
};
