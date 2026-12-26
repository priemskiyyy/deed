import type { ValibotStep } from "src/agents/known/ValibotStep";

/** Valibot counts them as changes, and they change nothing but the type. */
const TYPED = ["brand", "flavor", "readonly"];

/** Whether a step in a `pipe` of Valibot leaves the value as it is. It says so itself. */
export const isLooking = ({ kind, type }: ValibotStep) =>
  kind !== "transformation" || TYPED.includes(type);
