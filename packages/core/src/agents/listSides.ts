/** Each of those that speak together about one value, with whoever stands beside it. */
export const listSides = (
  sides: unknown[],
  beside: unknown[],
): [side: unknown, others: unknown[]][] =>
  sides.map((side) => [
    side,
    [...beside, ...sides.filter((other) => other !== side)],
  ]);
