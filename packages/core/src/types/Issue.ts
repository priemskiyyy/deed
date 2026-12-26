type Step = PropertyKey | { key: PropertyKey };

/** What a schema has against a value, and where. */
export type Issue = {
  message: string;
  path?: ArrayLike<Step> | undefined;
  /** What was thrown, where a library says so. */
  cause?: unknown;
};
