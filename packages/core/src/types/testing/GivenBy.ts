import type { Actions } from "src/types/Actions";
import type { Given } from "src/types/Given";

/** What an action needs, found by its name. */
export type GivenBy<
  All extends Actions,
  Id extends string,
> = Id extends `${infer Group}.${infer Name}`
  ? Name extends keyof All[Group]
    ? Given<All[Group][Name]>
    : never
  : never;
