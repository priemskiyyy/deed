import type { AnyApp, StressOptions } from "@priemskiyyy/deed/testing";

/**
 * What a `deed.config.ts` exports. Make it with `config()`.
 *
 * @example
 * ```ts
 * const mine: Config = config({ create: createApp });
 * ```
 */
export type Config = StressOptions<AnyApp> & {
  /** A new app each time, with stand-ins for whatever costs money. The same as for `attack` and `stress`. */
  create: () => AnyApp | Promise<AnyApp>;
};
