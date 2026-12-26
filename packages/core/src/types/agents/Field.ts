import type { Json } from "src/types/agents/Json";

/** A field of a value, by its name, with the whole value around it. */
export type Field = { name: string; value: Json };
