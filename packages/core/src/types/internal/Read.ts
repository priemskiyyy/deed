/** What a schema said about a value. */
export type Read =
  | { status: "right"; value: unknown }
  /** `fields` are those that the issues are about, where the library says so. */
  | { status: "wrong"; issues: string[]; fields: string[] }
  | { status: "broken"; error: unknown }
  /** It answers with a promise, and nobody can wait for it. */
  | { status: "waiting"; error: unknown };
