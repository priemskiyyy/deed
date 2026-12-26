import { fingerprint } from "src/rules/fingerprint";
import { expect, test } from "vitest";

const isSame = (one: unknown, other: unknown) =>
  fingerprint(one) === fingerprint(other);

test("what is the same", () => {
  expect(isSame({ a: 1, b: [2] }, { b: [2], a: 1 })).toBe(true);
  expect(isSame({ a: 1, b: undefined }, { a: 1 })).toBe(true);
  expect(isSame(new Date(5), new Date(5))).toBe(true);
  expect(isSame(new Set([1, 2]), new Set([2, 1]))).toBe(true);
  expect(isSame(new Map([["a", { b: 1 }]]), new Map([["a", { b: 1 }]]))).toBe(
    true,
  );
  expect(isSame(Object.create(null), {})).toBe(true);
});

test("what is not", () => {
  const all = [
    null,
    undefined,
    Number.NaN,
    0,
    "0",
    5n,
    "5n",
    "null",
    true,
    [],
    {},
    [[]],
    ["a,b"],
    ["a", "b"],
    { a: "b" },
    { "a:b": 1 },
    new Date(5),
    new Date(6),
    new Map([["a", "b"]]),
    new Map([["a,b", ""]]),
    new Set(["a"]),
    new File(["1"], "one"),
    new File(["1"], "one"),
    () => {},
    () => {},
    Symbol("a"),
  ];

  expect(new Set(all.map((one) => fingerprint(one))).size).toBe(all.length);
});

test("a thing that nobody can read is the same as itself", () => {
  const file = new File(["1"], "one");

  expect(isSame({ file }, { file })).toBe(true);
});

test("a circle comes to an end, and is another one than its neighbour", () => {
  const circle: { next: unknown; other: unknown } = { next: null, other: null };
  const twin: { next: unknown; other: unknown } = { next: null, other: null };

  circle.next = circle;
  twin.other = twin;

  expect(isSame(circle, circle)).toBe(true);
  expect(isSame(circle, twin)).toBe(false);
});

test("an object of a class is itself, or what is in it", () => {
  class Note {
    constructor(public title: string) {}
  }

  const isSameInside = (one: unknown, other: unknown) =>
    fingerprint(one, { isDeep: true }) === fingerprint(other, { isDeep: true });

  expect(isSame(new Note("a"), new Note("a"))).toBe(false);
  expect(isSameInside(new Note("a"), new Note("a"))).toBe(true);
  expect(isSameInside(new Note("a"), new Note("b"))).toBe(false);
  expect(isSameInside(new Note("a"), { title: "a" })).toBe(false);
  expect(isSameInside(new File([], "a"), new File([], "a"))).toBe(false);
});
