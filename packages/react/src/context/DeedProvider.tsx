import { DeedContext } from "src/context/DeedContext";
import { useClock } from "src/hooks/internal/useClock";
import type { DeedProviderProps } from "src/types/DeedProviderProps";

/**
 * Hands one Deed to the tree below, and does nothing else.
 *
 * @example
 * ```tsx
 * <DeedProvider deed={deed}>
 *   <App />
 * </DeedProvider>
 * ```
 */
export const DeedProvider = ({ deed, children }: DeedProviderProps) => {
  useClock();

  return <DeedContext value={deed}>{children}</DeedContext>;
};
