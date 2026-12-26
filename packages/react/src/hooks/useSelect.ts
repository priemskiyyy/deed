import { useKept } from "src/hooks/internal/useKept";
import { useLine } from "src/hooks/internal/useLine";
import { useProvided } from "src/hooks/internal/useProvided";
import type { RegisteredDeed } from "src/types/RegisteredDeed";

type Selection = Parameters<RegisteredDeed["select"]>[0];

// Outside of the component, because the line lives longer than whoever was the first.
const createListening = (deed: RegisteredDeed) => ({
  deed,
  join: (heard: object) => deed.select(heard),
});

/**
 * Says what is selected for as long as this component is there: every key, every button and every row of the menu is about it. Of two that select the same field, the one further down in the tree wins. A `null` selects nothing.
 *
 * @example
 * ```ts
 * useSelect({ note });
 * ```
 */
export const useSelect = (selection: Selection) => {
  const deed = useProvided("useSelect()");
  const kept = useKept(selection);

  useLine(deed, () => createListening(deed), kept);
};
