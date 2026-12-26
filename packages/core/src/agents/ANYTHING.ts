import type { JsonSchema } from "src/types/agents/JsonSchema";

/** What somebody says who lets something through without a word, and leaves it as it is. Always the same, so that it counts once however deep it is, and is not taken for a word. */
export const ANYTHING: JsonSchema = {};
