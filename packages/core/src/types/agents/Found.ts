import type { Json } from "src/types/agents/Json";

/** A value as an agent gets it, and what it was before it became JSON. */
export type Found = { json: Json; was: unknown };
