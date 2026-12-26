import type { Offer } from "src/types/Offer";

/** An offer, and what the one from before has to be compared by. */
export type Row = { offer: Offer; input: string };
