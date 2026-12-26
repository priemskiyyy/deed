/** Gives the object from before for as long as a new one says the same. So React sees no change where there is none. */
export const createKeeper = <Value extends object>(
  isSame: (one: Value, other: Value) => boolean,
) => {
  let kept: Value | null = null;

  return (value: Value) => {
    if (kept === null || !isSame(kept, value)) {
      kept = value;
    }

    return kept;
  };
};
