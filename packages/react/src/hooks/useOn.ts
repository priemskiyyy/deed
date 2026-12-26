import type { Brought, Handle } from "@priemskiyyy/deed";
import { useEffect, useInsertionEffect, useMemo, useRef } from "react";
import { useLine } from "src/hooks/internal/useLine";
import { useProvided } from "src/hooks/internal/useProvided";
import type { RegisteredDeed } from "src/types/RegisteredDeed";
import { findHandle } from "src/utils/findHandle";

// Outside of the component, because the line lives longer than whoever was the first.
const createListening = <One>(deed: RegisteredDeed, handle: Handle<One>) => ({
  deed,
  join: (heard: object) => handle.on(heard),
});

/**
 * Does an action for as long as this component is there, or offers what to choose from. Of two that do the same, the one further down in the tree wins.
 *
 * @example
 * ```ts
 * useOn(notes.find, { run: () => field.current?.focus() });
 * useOn(documents.open, {
 *   choices: () =>
 *     documents.map(({ id, title }) => ({ id, title, input: { document: id } })),
 * });
 * ```
 */
export const useOn = <One>(handle: Handle<One>, brought: Brought<One>) => {
  const deed = useProvided("useOn()");
  const own = findHandle(deed, handle);
  const latest = useRef(brought);
  const { run, choices } = brought;
  const [hasRun, hasChoices] = [run !== undefined, choices !== undefined];

  // The menu asks for the choices while it renders, where no `useEffectEvent` may be called. Whoever asks in a layout effect gets the newest ones too.
  useInsertionEffect(() => {
    latest.current = brought;
  });

  // The same functions on every render, because they always ask for the newest ones.
  const words = useMemo(
    (): Brought<One> => ({
      ...(hasRun && {
        run: (input, context) => latest.current.run?.(input, context),
      }),
      ...(hasChoices && { choices: () => latest.current.choices?.() ?? [] }),
    }),
    [hasRun, hasChoices],
  );

  useLine(own, () => createListening(deed, own), words);

  useEffect(() => {
    if (hasChoices) {
      deed.refresh();
    }
  }, [deed, hasChoices, choices]);
};
