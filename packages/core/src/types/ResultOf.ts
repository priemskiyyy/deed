type AwaitedOf<Run> = Run extends (...all: never[]) => infer Result
  ? Awaited<Result>
  : never;

/**
 * What an action gives when it is done.
 *
 * @example
 * ```ts
 * type Result = ResultOf<typeof count>; // number
 * ```
 */
export type ResultOf<One> = One extends { run?: infer Run }
  ? AwaitedOf<Run>
  : never;
