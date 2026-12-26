import { DeedError } from "@priemskiyyy/deed";
import type { AnyDeed, Handle } from "@priemskiyyy/deed";

/** The same name in the same list is the same action, for whoever it is. */
const isSame = <One>(
  found: { id: string } | undefined,
  { id }: Handle<One>,
): found is Handle<One> => found?.id === id;

/**
 * The same action in the Deed of the tree. A handle may come from a module, and the tree may be about somebody else: on a server, or in a test. What the button says and what it does then has to be about the person of the tree.
 */
export const findHandle = <One>(deed: AnyDeed, handle: Handle<One>) => {
  const [group = "", name = ""] = handle.id.split(".");
  const found = deed.do[group]?.[name];

  if (!isSame(found, handle)) {
    throw new DeedError({
      code: "WRONG_LIST",
      message: `"${handle.id}" is not in the list of the Deed of this <DeedProvider>.`,
    });
  }

  return found;
};
