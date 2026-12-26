import type { InOf } from "src/types/InOf";
import type { Schema } from "src/types/Schema";

/** Asks that `run` gives what `output` names. Nothing is asked where one of them is not there. */
export type Fits<Result, Output> = unknown extends Result
  ? unknown
  : Output extends Schema
    ? Awaited<Result> extends InOf<Output>
      ? unknown
      : { output: "What run gives does not fit this output" }
    : unknown;
