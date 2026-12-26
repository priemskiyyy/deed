import type { Actions } from "src/types/Actions";

/** All the actions of a list, as a union. */
export type EachOf<All extends Actions> = {
  [Group in keyof All]: All[Group][keyof All[Group]];
}[keyof All];
