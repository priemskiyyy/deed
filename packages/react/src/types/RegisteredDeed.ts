import type { AnyDeed } from "@priemskiyyy/deed";
import type { Register } from "src/types/Register";

/**
 * The Deed of your app, or any when none is registered.
 *
 * @example
 * ```ts
 * type Row = ReturnType<RegisteredDeed["offers"]>[number];
 * ```
 */
export type RegisteredDeed = Register extends {
  deed: infer One extends AnyDeed;
}
  ? One
  : AnyDeed;
