import type { AnyApp, StressOptions } from "@priemskiyyy/deed/testing";
import type { Config } from "src/types/Config";

/**
 * Tells the command which app is yours. Write it as `deed.config.ts` beside your package.json. Inputs, moves and laws are those of `attack` and `stress`, so a test can take them from here.
 *
 * @example
 * ```ts
 * export default config({
 *   create: createApp,
 *   inputs: { "notes.archive": [{ note: "1" }, { note: "2" }] },
 * });
 * ```
 */
export function config<App extends AnyApp>(
  options: StressOptions<App> & { create: () => App | Promise<App> },
): Config;

export function config(options: unknown): unknown {
  return options;
}
