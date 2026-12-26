import type { AnyApp } from "src/types/testing/AnyApp";

/** What one life of an app is made of. */
export type LifeOptions<App extends AnyApp> = {
  app: App;
  inputs: Map<string, object[]>;
  moves: Map<string, (app: App) => unknown>;
  laws: Map<string, (app: App) => boolean | string>;
  mayFail: (error: unknown) => boolean;
  patience: number;
};
