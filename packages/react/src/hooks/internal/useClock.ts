import { useLayoutEffect, useState } from "react";
import { tree } from "src/utils/tree";

/** Tells the tree when React has done what it had to do anyway. The provider renders for that, and its `children` do not. */
export const useClock = () => {
  const [round, setRound] = useState(0);

  useLayoutEffect(() => tree.start(setRound), []);

  useLayoutEffect(() => {
    tree.finish(round, setRound);
  }, [round]);
};
