import { findOrigin } from "src/agents/findOrigin";
import { readJson } from "src/agents/readJson";
import { expect, test } from "vitest";

test("a value as an agent gets it, and what it was", () => {
  const value = {
    id: "1",
    none: null,
    rows: [{ at: new Date(0), all: [1] }, undefined],
    run: () => 1,
  };

  const found = readJson(value);

  expect(found?.json).toEqual({
    id: "1",
    none: null,
    rows: [{ at: "1970-01-01T00:00:00.000Z", all: [1] }, null],
  });
  expect(found?.was).toBe(value);
});

test("a text, a number and nothing", () => {
  expect(readJson("a")).toEqual({ json: "a", was: "a" });
  expect(readJson(null)).toEqual({ json: null, was: null });
  expect(readJson(undefined)).toBe(undefined);
});

test("of what writes itself as something else nobody knows what it was", () => {
  const note = { id: "1", toJSON: () => ({ id: "2" }) };
  const rows = { 0: "1", toJSON: () => ["1"] };
  const named = Object.assign([1], { toJSON: () => ({ first: 1 }) });
  const text = { toJSON: () => "1" };

  const [origin, ...others] = [note, rows, named, text].map((was) => {
    const found = readJson(was);

    if (found === undefined) {
      return undefined;
    }

    return findOrigin(found);
  });

  expect(origin).toBe(note);
  expect(others).toEqual([undefined, undefined, undefined]);
});
