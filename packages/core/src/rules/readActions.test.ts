import { action } from "src/action";
import { Deed } from "src/Deed";
import type { Actions } from "src/types/Actions";
import { expect, test } from "vitest";

const create = (actions: Actions) => () => new Deed({ actions });
const plain = action({ title: () => "x", run: () => {} });

test("a wrong list is told at once", () => {
  expect(create({ a: { b: { run: () => {} } } })).toThrow("nobody can see it");
  expect(
    create({ a: { b: { title: () => "x", kind: "final", undo: () => {} } } }),
  ).toThrow('is "final", and has an undo');
  expect(
    create({ a: { b: { title: () => "x", kind: "read", undo: () => {} } } }),
  ).toThrow('is "read", and has an undo');
  expect(create({ a: { b_c: plain }, a_b: { c: plain } })).toThrow(
    "have the same name for agents",
  );
});

test("two names that would be one", () => {
  expect(create({ "a.b": { c: plain }, a: { "b.c": plain } })).toThrow(
    "cannot be a name",
  );
  expect(create({ a: { "1": plain } })).toThrow('"a.1" cannot be a name');
  expect(create({ "": { b: plain } })).toThrow("cannot be a name");
});

test("a name that no agent takes", () => {
  const long = "x".repeat(63);

  expect(create({ a: { [long]: plain } })).not.toThrow();
  expect(
    create({
      a: { [long]: { describe: "Does one thing", kind: "read" } },
    }),
  ).toThrow("longer than 64 letters");
});

test("every action, in the order in which it was written", () => {
  expect(
    create({ b: { z: plain, a: plain }, a: { b: plain } })()
      .known()
      .map(({ id }) => id),
  ).toEqual(["b.z", "b.a", "a.b"]);
});
