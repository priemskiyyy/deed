import { DeedError } from "@priemskiyyy/deed";
import { useContext } from "react";
import { DeedContext } from "src/context/DeedContext";

/** The Deed of the tree, or an error that says who looked for it. */
export const useProvided = (reader: string) => {
  const deed = useContext(DeedContext);

  if (deed === null) {
    throw new DeedError({
      code: "NO_PROVIDER",
      message: `${reader} was called outside a <DeedProvider>.`,
    });
  }

  return deed;
};
