import { useSyncExternalStore } from "react";
import { useProvided } from "src/hooks/internal/useProvided";
import type { RegisteredDeed } from "src/types/RegisteredDeed";

/**
 * Gives the rows of the menu, which are also the shortcuts. The component renders only when one of them says something else.
 *
 * @example
 * ```tsx
 * const offers = useOffers();
 * const rows = offers.filter(({ state }) => state !== "absent");
 * ```
 */
export const useOffers = (): ReturnType<RegisteredDeed["offers"]> => {
  const { subscribe, offers } = useProvided("useOffers()");

  return useSyncExternalStore(subscribe, offers, offers);
};
