import fc from "fast-check";
import type { Given, ModelRule } from "src/laws/model.fixture";
import type { Kind } from "src/types/Kind";

const FIELDS = ["note", "tag"];
const VALUES = ["1", "2", "3"];
const NAMES = ["a", "b", "c", "d"];

/** What people, agents, components and the world do. `rule` is the place of an action in the list, and `pick` the place of whatever is open. */
export type Step =
  | { act: "select"; fields: Given }
  | { act: "mount"; rule: number }
  | { act: "leave"; pick: number }
  | { act: "press"; rule: number; given: Given }
  | { act: "code"; rule: number; given: Given }
  | { act: "row"; rule: number }
  /** Some bring the word of a person along, and nothing is drawn then. */
  | { act: "agent"; rule: number; given: Given; brings: Brought }
  | { act: "give up"; pick: number }
  | { act: "answer"; isYes: boolean }
  /** Presses the button of what the question is about, and does not answer it. */
  | { act: "press anyway" }
  | { act: "finish"; pick: number; isGood: boolean }
  | { act: "undo"; isGood: boolean }
  | { act: "reset" }
  | { act: "who"; name: string }
  | { act: "odd"; value: string; isOdd: boolean }
  | { act: "rights"; areKnown: boolean };

/** What code answers instead of a screen. `mistake` breaks. */
export type Brought = "yes" | "no" | "mistake" | null;

export type Plan = {
  rules: ModelRule[];
  /** While somebody listens, the menu is not made anew each time. */
  isHeard: boolean;
  /** What a button is asked about after each step. */
  given: Given[];
  steps: Step[];
};

const RULE = fc.nat({ max: NAMES.length - 1 });
const PICK = fc.nat({ max: 20 });

const createGiven = (withNull: number): fc.Arbitrary<Given> =>
  fc.dictionary(
    fc.constantFrom(...FIELDS),
    fc.oneof(
      { weight: 9, arbitrary: fc.constantFrom(...VALUES) },
      { weight: withNull, arbitrary: fc.constant(null) },
    ),
    { maxKeys: FIELDS.length },
  );

const createRule = (name: string) =>
  fc
    .record({
      id: fc.constant(`x.${name}`),
      kind: fc.constantFrom<Kind>("read", "change", "change", "final"),
      fields: fc.uniqueArray(
        fc.record({
          name: fc.constantFrom(...FIELDS),
          isNullable: fc.boolean(),
        }),
        { selector: (field) => field.name, maxLength: FIELDS.length },
      ),
      isStrict: fc.boolean(),
      owner: fc.constantFrom(null, null, "ada", "bob"),
      decides: fc.constantFrom<ModelRule["decides"]>(null, null, "can", "when"),
      hasRun: fc.constantFrom(true, true, true, false),
      hasUndo: fc.constantFrom(true, true, false),
    })
    .map((rule) => ({
      ...rule,
      hasUndo: rule.hasUndo && rule.kind === "change",
    }));

const steps = (
  weight: number,
  arbitrary: fc.Arbitrary<Step>,
): fc.WeightedArbitrary<Step> => ({ weight, arbitrary });

const STEP = fc.oneof(
  steps(
    3,
    createGiven(2).map((fields) => ({ act: "select", fields })),
  ),
  steps(
    2,
    RULE.map((rule) => ({ act: "mount", rule })),
  ),
  steps(
    3,
    PICK.map((pick) => ({ act: "leave", pick })),
  ),
  steps(
    9,
    fc
      .tuple(RULE, createGiven(1))
      .map(([rule, given]) => ({ act: "press", rule, given })),
  ),
  steps(
    2,
    fc
      .tuple(RULE, createGiven(1))
      .map(([rule, given]) => ({ act: "code", rule, given })),
  ),
  steps(
    2,
    RULE.map((rule) => ({ act: "row", rule })),
  ),
  steps(
    7,
    fc
      .tuple(
        RULE,
        createGiven(1),
        fc.oneof(
          { weight: 7, arbitrary: fc.constant<Brought>(null) },
          {
            weight: 1,
            arbitrary: fc.constantFrom<Brought>("yes", "no", "mistake"),
          },
        ),
      )
      .map(([rule, given, brings]) => ({ act: "agent", rule, given, brings })),
  ),
  steps(
    2,
    PICK.map((pick) => ({ act: "give up", pick })),
  ),
  steps(
    4,
    fc
      .constantFrom(true, true, false)
      .map((isYes) => ({ act: "answer", isYes })),
  ),
  steps(2, fc.constant<Step>({ act: "press anyway" })),
  steps(
    9,
    fc
      .tuple(PICK, fc.constantFrom(true, true, true, false))
      .map(([pick, isGood]) => ({ act: "finish", pick, isGood })),
  ),
  steps(
    5,
    fc
      .constantFrom(true, true, false)
      .map((isGood) => ({ act: "undo", isGood })),
  ),
  steps(1, fc.constant<Step>({ act: "reset" })),
  steps(
    4,
    fc.constantFrom("ada", "bob").map((name) => ({ act: "who", name })),
  ),
  steps(
    5,
    fc
      .tuple(fc.constantFrom(...VALUES), fc.boolean())
      .map(([value, isOdd]) => ({ act: "odd", value, isOdd })),
  ),
  steps(
    4,
    fc.boolean().map((areKnown) => ({ act: "rights", areKnown })),
  ),
);

const ACTS: Step["act"][] = [
  "select",
  "mount",
  "leave",
  "agent",
  "give up",
  "press anyway",
  "reset",
  "who",
  "odd",
  "rights",
];

/** A life in which everything happens gets nowhere: with each new person nothing can be taken back any more. So each life goes without some of it. */
const STEPS = fc
  .tuple(
    fc.subarray(ACTS),
    fc.array(STEP, { minLength: 1, maxLength: 80, size: "max" }),
  )
  .map(([missing, steps]) => steps.filter(({ act }) => !missing.includes(act)));

/** A random list of actions, and a random life with them. */
export const PLANS: fc.Arbitrary<Plan> = fc.record({
  rules: fc.tuple(...NAMES.map(createRule)),
  isHeard: fc.boolean(),
  given: fc.array(createGiven(1), { minLength: 1, maxLength: 3 }),
  steps: STEPS,
});
