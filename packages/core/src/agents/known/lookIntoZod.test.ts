import { createLookup } from "src/agents/known/createLookup";
import { lookIntoZod } from "src/agents/known/lookIntoZod";
import { expect, test } from "vitest";
import { z } from "zod";

const findChange = createLookup(lookIntoZod);

test("a kind of schema that comes with a later version of Zod may do anything", () => {
  const text = z.string();
  const { _zod: inside, "~standard": standard } = text;

  const later = {
    "~standard": standard,
    _zod: { ...inside, def: { ...inside.def, type: "later" } },
  };

  expect(findChange(text)).toBe("none");
  expect(findChange(later)).toBe("any");
});
