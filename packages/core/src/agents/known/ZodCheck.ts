/** What Deed reads of a check of Zod: https://zod.dev/packages/core#checks */
export type ZodCheck = {
  check?: string;
  format?: string;
  /** What a `refine` asks. A `superRefine` has none, and may change what it looks at. */
  fn?: unknown;
};
