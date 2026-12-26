/** Numbers that look like chance, and are the same again for the same seed. */
export class Random {
  #state: number;

  constructor(seed: number) {
    this.#state = seed >>> 0;
  }

  /** From 0 to one less than `end`. */
  below(end: number) {
    this.#state = (this.#state + 0x6d2b79f5) >>> 0;

    const state = this.#state;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);

    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);

    const share = ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;

    return Math.floor(share * end);
  }

  /** `undefined` only from an empty list. */
  pick<Item>(all: ArrayLike<Item>) {
    return all[this.below(all.length)];
  }
}
