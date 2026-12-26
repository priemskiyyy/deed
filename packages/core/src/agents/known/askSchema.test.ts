import { askSchema } from "src/agents/known/askSchema";
import { expect, test } from "vitest";
import { z } from "zod";

test("what a library says about a value", () => {
  const Row = z.object({ id: z.string().trim() });

  expect(askSchema(Row, { id: "1" })).toBe("takes");
  // It leaves out what it does not name, and what it names stays the same.
  expect(askSchema(Row, { id: "1", more: 2 })).toBe("takes");
  expect(askSchema(Row, { id: " 1" })).toBe("changes");
  expect(askSchema(Row, { id: 1 })).toBe("refuses");
  expect(askSchema(z.array(Row), [{ id: "1" }, { id: " 1" }])).toBe("changes");
  expect(askSchema(z.string().default("x"), undefined)).toBe("changes");
});

test("nobody waits for an answer, and one that breaks is none", () => {
  expect(
    askSchema(
      z.string().refine(() => Promise.resolve(false)),
      "a",
    ),
  ).toBe("unclear");
  expect(
    askSchema(
      z.string().refine(() => {
        throw new Error("It broke.");
      }),
      "a",
    ),
  ).toBe("unclear");
});
