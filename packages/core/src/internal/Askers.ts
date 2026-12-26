/** Everybody who waits for the same run. It is given up once nobody waits any more. */
export class Askers {
  #controller = new AbortController();
  /** For each, what makes it hear nothing any more. */
  #waiting = new Set<() => void>();

  get signal() {
    return this.#controller.signal;
  }

  /** Whoever comes without a signal stays to the end. */
  add(signal: AbortSignal | undefined) {
    const leave = () => {
      this.#waiting.delete(stop);

      if (this.#waiting.size === 0) {
        this.#controller.abort();
      }
    };

    const stop = () => {
      signal?.removeEventListener("abort", leave);
    };

    this.#waiting.add(stop);
    signal?.addEventListener("abort", leave);

    if (signal?.aborted === true) {
      leave();
    }
  }

  /** It is over. Whoever gives up now gives up nothing. */
  end() {
    for (const stop of this.#waiting) {
      stop();
    }
  }
}
