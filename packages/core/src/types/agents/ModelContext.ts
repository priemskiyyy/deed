/**
 * The part of WebMCP that is used: https://webmachinelearning.github.io/webmcp
 *
 * @example
 * ```ts
 * const context: ModelContext = { registerTool: (tool) => list.push(tool) };
 * ```
 */
export type ModelContext = {
  registerTool: (tool: object, options: { signal: AbortSignal }) => unknown;
};
