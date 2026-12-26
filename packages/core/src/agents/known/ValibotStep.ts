import type { ValibotSchema } from "src/agents/known/ValibotSchema";

/** Everything else that can be in a `pipe`. */
type ValibotAction = {
  kind: "validation" | "transformation" | "metadata";
  type: string;
};

export type ValibotStep = ValibotSchema | ValibotAction;
