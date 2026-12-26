import type { Place } from "src/types/Place";

/** A component in the tree, for as long as it lives. */
export type Seat = {
  /** The position of its first place. Whoever came later has a higher one. */
  first: number;
  /** The one that is on the screen. */
  place: Place;
  /** Whether it was asked for a new place, and has none yet. */
  isAsked: boolean;
  /** How often in a row it went away when it was asked. */
  misses: number;
  /** The last position that anybody had taken before it went away. */
  leftAfter: number;
};
