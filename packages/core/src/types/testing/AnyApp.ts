import type { AnyDeed } from "src/types/AnyDeed";

/** A fresh app to try things in, with stand-ins for whatever costs money. */
export type AnyApp = {
  deed: AnyDeed;
  /** Everything that an action may change. */
  state: () => unknown;
};
