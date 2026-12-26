import type { Seat } from "src/types/Seat";

/** Whether nobody knows who of two stands before the other one, and new places would tell. Whoever was asked already looks again once it has its place. Two that have answered the same call apart will do so again, because each is in a tree of its own. */
export const isUnclear = (one: Seat, other: Seat) => {
  if (one.isAsked || other.isAsked) {
    return false;
  }

  const [{ pass }, { pass: next }] = [one.place, other.place];

  return (
    pass !== next && (pass.renewal === null || pass.renewal !== next.renewal)
  );
};
