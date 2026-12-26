import type { Pass } from "src/types/Pass";

/** Where a component stands in the tree. Only two of one pass of React can be compared. `renewal` says how many calls for new places there had been. */
export type Place = { pass: Pass; position: number; renewal: number };
