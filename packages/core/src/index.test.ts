import * as agents from "src/agents";
import * as core from "src/index";
import * as testing from "src/testing";
import { expect, test } from "vitest";

test("exports nothing by accident", () => {
  expect(Object.keys(core)).toEqual(["action", "Deed", "DeedError"]);
  expect(Object.keys(agents)).toEqual(["mcp", "tools", "webmcp"]);
  expect(Object.keys(testing)).toEqual([
    "attack",
    "compareOutlines",
    "outline",
    "stress",
  ]);
});
