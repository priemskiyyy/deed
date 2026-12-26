import type { ActionsOf } from "src/types/testing/ActionsOf";
import type { AnyApp } from "src/types/testing/AnyApp";
import type { Inputs } from "src/types/testing/Inputs";

/**
 * How an app is stressed.
 *
 * @example
 * ```ts
 * const options: StressOptions<App> = {
 *   inputs: { "notes.archive": [{ note: "1" }, { note: "2" }] },
 *   moves: { "somebody else archives": ({ notes }) => notes.archive("2") },
 *   laws: { "no note is lost": ({ notes }) => notes.size === 3 },
 * };
 * ```
 */
export type StressOptions<App extends AnyApp> = {
  /** What to try each action with. */
  inputs?: Inputs<ActionsOf<App["deed"]>>;
  /** Whatever else happens to your app: the network goes, a right is lost, another tab changes something. */
  moves?: { [name: string]: (app: App) => unknown };
  /** What has to be true whenever nothing runs. A text says what is wrong. */
  laws?: { [name: string]: (app: App) => boolean | string };
  /** What may fail, such as a request after you took the network away. By default nothing may. */
  mayFail?: (error: unknown) => boolean;
  /** So many new apps. 50 without it. */
  lives?: number;
  /** So many things happen in each of them. 25 without it. */
  steps?: number;
  /** The same number gives the same lives. */
  seed?: number;
  /** Milliseconds after which something that still runs has no end. 1000 without it. */
  patience?: number;
};
