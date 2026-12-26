import type { Change } from "src/types/agents/Change";

/** What Deed sees of one schema. */
export type Seen<Kind> = {
  /** What this one does itself, without those that are in it. */
  own: Change[];
  /** Those that look at the very same value. */
  around: Kind[];
  /** Any other, also the shapes of a union. */
  inside: Kind[];
};
