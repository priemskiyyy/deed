import { useProvided } from "src/hooks/internal/useProvided";
import type { RegisteredDeed } from "src/types/RegisteredDeed";

/**
 * Gives the Deed of this tree.
 *
 * @example
 * ```ts
 * const deed = useDeed();
 * const { archive } = deed.do.notes;
 * ```
 */
export const useDeed = (): RegisteredDeed => useProvided("useDeed()");
