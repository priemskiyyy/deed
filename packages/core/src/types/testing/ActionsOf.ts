import type { Actions } from "src/types/Actions";

/** The list that a Deed was made of. */
export type ActionsOf<One> = One extends { options: { actions: infer All } }
  ? All extends Actions
    ? All
    : never
  : never;
