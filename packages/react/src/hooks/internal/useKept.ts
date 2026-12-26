import { useState } from "react";
import { createKeeper } from "src/utils/createKeeper";
import { isSameInput } from "src/utils/isSameInput";

/** The same object for as long as it says the same. One that is written in a component is a new one on every render. */
export const useKept = <Value extends object>(value: Value) => {
  // What it gives always says the same as `value`, so a render that React throws away does no harm.
  const [keep] = useState(() => createKeeper<Value>(isSameInput));

  return keep(value);
};
