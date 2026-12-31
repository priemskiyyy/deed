import { runInNewContext } from "node:vm";
import { isSameInput } from "src/utils/isSameInput";
import { expect, test } from "vitest";

test("lists, days and whatever is in them", () => {
  expect(isSameInput({ notes: ["1"] }, { notes: ["1"] })).toBe(true);
  expect(isSameInput({ notes: ["1"] }, { notes: ["2"] })).toBe(false);
  expect(isSameInput({ notes: ["1"] }, { notes: ["1", "2"] })).toBe(false);
  expect(isSameInput({ notes: ["1"] }, { notes: { 0: "1" } })).toBe(false);
  expect(isSameInput({ day: new Date(5) }, { day: new Date(5) })).toBe(true);
  expect(isSameInput({ day: new Date(5) }, { day: new Date(6) })).toBe(false);
  expect(isSameInput({ note: null }, { note: {} })).toBe(false);
});

test("what comes from another realm", () => {
  const read = (at: number): unknown =>
    runInNewContext(`({ notes: [{ at: ${at} }], day: new Date(${at}) })`);

  expect(isSameInput(read(5), read(5))).toBe(true);
  expect(isSameInput(read(5), read(6))).toBe(false);
  expect(isSameInput(read(5), { notes: [{ at: 5 }], day: new Date(5) })).toBe(
    true,
  );
});

test("a field that says nothing is not another field", () => {
  expect(isSameInput({ note: undefined }, { folder: "1" })).toBe(false);
  expect(isSameInput({ note: undefined }, { folder: undefined })).toBe(false);
});

test("a file is only the same as itself", () => {
  const file = new File([], "a.txt");

  expect(isSameInput({ file }, { file })).toBe(true);
  expect(isSameInput({ file }, { file: new File([], "a.txt") })).toBe(false);
});

test("what leads back to itself comes to an end", () => {
  const createCircle = () => {
    const circle: { me?: unknown } = {};

    circle.me = circle;

    return circle;
  };

  expect(isSameInput(createCircle(), createCircle())).toBe(false);
});
