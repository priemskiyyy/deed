/** A signal that is aborted as soon as one of them is. Call `stop` when nobody needs it any more. */
export const joinSignals = (signals: (AbortSignal | undefined)[]) => {
  const controller = new AbortController();

  const abort = () => {
    controller.abort();
  };

  const stop = () => {
    for (const signal of signals) {
      signal?.removeEventListener("abort", abort);
    }
  };

  for (const signal of signals) {
    signal?.addEventListener("abort", abort);

    if (signal?.aborted === true) {
      abort();
    }
  }

  return { signal: controller.signal, stop };
};
