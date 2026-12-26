import { action } from "src/action";
import { say } from "src/agents/say";
import { Deed } from "src/Deed";
import { assertUnreachable } from "src/internal/assertUnreachable";
import { explainNo } from "src/rules/explainNo";
import { judge } from "src/rules/judge";
import { describe, expect, test } from "vitest";

const NEW = { state: "new", status: "new" };

const deed = new Deed({
  actions: { notes: { find: action({ title: () => "Find a note" }) } },
});

// The types refuse all of these, so each is called as JavaScript would.
describe("a case that somebody forgot breaks, and is never taken for another", () => {
  test.each<[string, (...all: never[]) => unknown, unknown[]]>([
    ["by itself", assertUnreachable, [NEW]],
    ["a state that cannot be run", explainNo, [NEW]],
    ["an outcome for an agent", say, [deed, {}, NEW]],
    [
      "an input that was read",
      judge,
      [
        {
          action: {},
          person: { isKnown: true, who: "ada" },
          run: () => {},
          read: NEW,
        },
      ],
    ],
  ])("%s", (_, take, all) => {
    expect(() => {
      Reflect.apply(take, null, all);
    }).toThrow('Deed: nobody expected {"state":"new","status":"new"}.');
  });
});
