import { knowArkType } from "src/agents/known/knowArkType";
import type { Knowing } from "src/agents/known/Knowing";
import { knowValibot } from "src/agents/known/knowValibot";
import { knowZod } from "src/agents/known/knowZod";

/** How to ask each library for what it knows and does not write. Effect has no way to ask, and leaves out by itself whatever a shape does not name. */
export const LIBRARIES: { [vendor: string]: Knowing } = {
  arktype: knowArkType,
  valibot: knowValibot,
  zod: knowZod,
};
