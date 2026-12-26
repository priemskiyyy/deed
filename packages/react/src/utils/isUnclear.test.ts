import type { Seat } from "src/types/Seat";
import { isUnclear } from "src/utils/isUnclear";
import { expect, test } from "vitest";

const createSeat = (
  renewal: number | null,
  { isAsked }: Pick<Seat, "isAsked"> = { isAsked: false },
): Seat => ({
  first: 1,
  place: { pass: { renewal }, position: 1, renewal: 0 },
  isAsked,
  misses: 0,
  leftAfter: 0,
});

test("two that React has rendered at another time cannot be compared", () => {
  const seat = createSeat(null);

  expect(isUnclear(seat, seat)).toBe(false);
  expect(isUnclear(seat, createSeat(null))).toBe(true);
  expect(isUnclear(createSeat(1), createSeat(2))).toBe(true);
});

test("new places would not help two that have answered the same call apart", () => {
  expect(isUnclear(createSeat(1), createSeat(1))).toBe(false);
});

test("whoever was asked looks again by itself", () => {
  const asked = createSeat(null, { isAsked: true });

  expect(isUnclear(createSeat(1), asked)).toBe(false);
  expect(isUnclear(asked, createSeat(1))).toBe(false);
});
