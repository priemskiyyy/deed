import { useEffect } from "react";
import { seen } from "src/seen";

/** Writes down each time that a component rendered. */
export const useSeen = (name: string) => {
  useEffect(() => {
    seen.renders.push(name);
  });
};
