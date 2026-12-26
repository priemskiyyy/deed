import type { DeedErrorCode } from "src/types/DeedErrorCode";

/**
 * What is wrong with an app, with a `code` to branch on. Your `onError` hears it.
 *
 * @example
 * ```ts
 * const onError = (error: unknown) => {
 *   if (error instanceof DeedError && error.code === "NOBODY_TO_ASK") {
 *     return showBug(error.message);
 *   }
 *
 *   flare.capture(error);
 * };
 * ```
 */
export class DeedError extends Error {
  override name = "DeedError";
  code;

  constructor({
    code,
    message,
    ...options
  }: {
    code: DeedErrorCode;
    message: string;
    cause?: unknown;
  }) {
    super(`Deed: ${message}`, options);

    this.code = code;
  }
}
