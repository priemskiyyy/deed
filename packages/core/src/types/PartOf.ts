/**
 * Some of what an action needs. What is selected fills the rest, also where something is `undefined`.
 *
 * @example
 * ```ts
 * const input: PartOf<{ note: string }> = { note: current?.id };
 * ```
 */
export type PartOf<Input> = { [Name in keyof Input]?: Input[Name] | undefined };
