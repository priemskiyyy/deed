import type { ValibotSchema } from "src/agents/known/ValibotSchema";
import { isRecord } from "src/internal/isRecord";

/** Whether something is a schema of Valibot, and not one of its actions. */
export const isValibot = (value: unknown): value is ValibotSchema =>
  isRecord(value) && value["kind"] === "schema" && "~standard" in value;
