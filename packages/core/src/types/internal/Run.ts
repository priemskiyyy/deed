import type { Askers } from "src/internal/Askers";
import type { Confirm } from "src/types/Confirm";
import type { Outcome } from "src/types/Outcome";

/** Something that goes on now. */
export type Run = {
  askers: Askers;
  outcome: Promise<Outcome>;
  /** Before that, a person is asked. */
  isDoing: boolean;
  /** Who answers, when it is not the screen. */
  confirm: Confirm | undefined;
};
