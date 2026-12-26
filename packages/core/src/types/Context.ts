/**
 * What `run` and `undo` get besides the input.
 *
 * @example
 * ```ts
 * const run = ({ note }: { note: string }, { signal }: Context<User>) =>
 *   api.archive(note, { signal });
 * ```
 */
export type Context<Who = unknown> = {
  who: Who;
  /** Aborted once everybody who asked for it gave up. Only agents give up. */
  signal: AbortSignal;
  /** `code`, `button`, `menu`, `webmcp`, `mcp`, or what you wrote. */
  from: string;
};
