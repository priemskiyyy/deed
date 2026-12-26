import { createCut } from "src/agents/createCut";
import { readJson } from "src/agents/readJson";
import type { Json } from "src/types/agents/Json";
import { expect, test } from "vitest";

const nest = (depth: number): Json => {
  if (depth === 0) {
    return { id: "0" };
  }

  return { id: `${depth}`, next: nest(depth - 1) };
};

test("what is deep down costs no more than what is on top", () => {
  // As Valibot writes two that belong together: nothing about what else may be there.
  const row = {
    type: "object",
    properties: { id: { type: "string" }, next: { $ref: "#" } },
  };

  const schema = { allOf: [row, { ...row }] };
  const value = nest(300);
  const start = performance.now();

  expect(
    createCut({ root: schema })({ json: value, was: value }, [schema]),
  ).toEqual(value);
  // It takes ten milliseconds, and two seconds when each step down adds a part.
  expect(performance.now() - start).toBeLessThan(500);
});

/** How often somebody looks into a shape for this many answers in each other. Each may be one of two, and only one of them is sure. */
const countLooks = (depth: number) => {
  let looks = 0;

  const createShape = (fields: { [name: string]: unknown }) => ({
    type: "object",
    get properties() {
      looks += 1;

      return { id: { type: "string" }, next: { $ref: "#" }, ...fields };
    },
  });

  const schema = {
    anyOf: [createShape({}), createShape({ note: { type: "string" } })],
  };

  const nestOpen = (step: number): object => ({
    id: `${step}`,
    note: undefined,
    ...(step > 0 && { next: nestOpen(step - 1) }),
  });

  const found = readJson(nestOpen(depth));

  if (found === undefined) {
    throw new Error("An object is always something in JSON.");
  }

  expect(createCut({ root: schema })(found, [schema])).toEqual(nest(depth));

  return looks;
};

test("what may be one of two is looked at once, however deep it is", () => {
  expect(countLooks(80)).toBeLessThan(countLooks(40) * 2.5);
});
