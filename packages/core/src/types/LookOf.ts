import type { IconIn } from "src/types/internal/IconIn";
import type { Look } from "src/types/Look";

/**
 * What a button has to know of one action.
 *
 * @example
 * ```ts
 * type Archive = LookOf<typeof archive>;
 * ```
 */
export type LookOf<One> = Look & {
  title: string;
  keys: string | null;
  icon: IconIn<One> | undefined;
};
