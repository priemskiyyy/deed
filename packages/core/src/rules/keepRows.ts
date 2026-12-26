import type { Row } from "src/types/internal/Row";

const isSame = (one: Row, other: Row) => {
  const { run: _, keywords, ...offer } = one.offer;

  return (
    one.input === other.input &&
    keywords.join("\n") === other.offer.keywords.join("\n") &&
    Object.entries(offer).every(([name, value]) =>
      Object.is(value, Reflect.get(other.offer, name)),
    )
  );
};

/**
 * Puts the rows from before in the place of new ones that say the same. So a menu renders only the rows that changed, and nothing at all when none did.
 */
export const keepRows = (before: Row[], now: Row[]) => {
  const rows = now.map((row, index) => {
    const known = before[index];

    if (known !== undefined && isSame(known, row)) {
      return known;
    }

    return row;
  });

  if (
    rows.length === before.length &&
    rows.every((row, index) => row === before[index])
  ) {
    return before;
  }

  return rows;
};
