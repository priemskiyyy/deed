/**
 * What came of a stress.
 *
 * @example
 * ```ts
 * const { broken, untouched }: Report = await stress(createApp);
 * ```
 */
export type Report = {
  lives: number;
  /** How often each thing happened. Look at it, because what never happened was not tried. */
  moves: { [name: string]: number };
  /** Whatever was never done, in any life. Give it better inputs. */
  untouched: string[];
  /** The first thing that went wrong, with the shortest story that still shows it. `null` when nothing did. */
  broken: { law: string; story: string[]; seed: number; life: number } | null;
};
