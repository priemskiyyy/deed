// Mistakes that somebody could make in this code. The tests have to notice each of them. See mutate.mjs.

const CORE = "packages/core/src";
const DEED = `${CORE}/Deed.ts`;
const ASKERS = `${CORE}/internal/Askers.ts`;
const QUESTIONS = `${CORE}/internal/Questions.ts`;
const VISIT = `${CORE}/internal/Visit.ts`;
const PILE = `${CORE}/internal/Pile.ts`;
const JUDGE = `${CORE}/rules/judge.ts`;
const FINGERPRINT = `${CORE}/rules/fingerprint.ts`;
const NAME_RUN = `${CORE}/rules/nameRun.ts`;
const KEEP_ROWS = `${CORE}/rules/keepRows.ts`;
const READ_ACTIONS = `${CORE}/rules/readActions.ts`;
const FIND_PART = `${CORE}/rules/findPart.ts`;
const NAME_VALUE = `${CORE}/rules/nameValue.ts`;
const OPEN_PARTS = `${CORE}/testing/attack/listOpenParts.ts`;
const READ_VALUE = `${CORE}/rules/readValue.ts`;
const COLLECT_FIELDS = `${CORE}/rules/collectFields.ts`;
const TOOLS = `${CORE}/agents/listTools.ts`;
const SAY = `${CORE}/agents/say.ts`;
const CUT = `${CORE}/agents/createCut.ts`;
const MAY_BE = `${CORE}/agents/mayBeObject.ts`;
const DESCRIBED = `${CORE}/agents/isDescribed.ts`;
const FITS = `${CORE}/agents/createFits.ts`;
const FITS_TEXT = `${CORE}/agents/fitsText.ts`;
const FITS_NUMBER = `${CORE}/agents/fitsNumber.ts`;
const PATTERN = `${CORE}/agents/readPattern.ts`;
const ADDRESS = `${CORE}/agents/isAddress.ts`;
const LEARN = `${CORE}/agents/known/learn.ts`;
const NEIGHBOURS = `${CORE}/agents/createNeighbours.ts`;
const THROUGH = `${CORE}/agents/letsMoreThrough.ts`;
const HIDES = `${CORE}/agents/hidesContent.ts`;
const FOLLOW = `${CORE}/agents/followRef.ts`;
const SELECTED = `${CORE}/agents/readSelected.ts`;
const TELL_INPUT = `${CORE}/agents/tellInput.ts`;
const REPORT_ONCE = `${CORE}/agents/reportOnce.ts`;
const MCP = `${CORE}/agents/mcp.ts`;
const WEBMCP = `${CORE}/agents/webmcp.ts`;
const TRY = `${CORE}/testing/attack/tryAction.ts`;
const CHECK_WORDS = `${CORE}/testing/attack/checkWords.ts`;
const CHECK_AGENTS = `${CORE}/testing/attack/checkAgents.ts`;
const CHECK_RESULT = `${CORE}/testing/attack/checkResult.ts`;
const COMPARE = `${CORE}/testing/compareOutlines.ts`;
const STRESS = `${CORE}/testing/stress.ts`;
const LIFE = `${CORE}/testing/stress/Life.ts`;
const SHORTEN = `${CORE}/testing/stress/shorten.ts`;
const REACT = "packages/react/src";
const CLI = "packages/cli/src";
const USE_ACTION = `${REACT}/hooks/useAction.ts`;
const USE_ON = `${REACT}/hooks/useOn.ts`;
const LINE = `${REACT}/utils/Line.ts`;
const PLACES = `${REACT}/utils/Places.ts`;
const UNCLEAR = `${REACT}/utils/isUnclear.ts`;
const USE_LINE = `${REACT}/hooks/internal/useLine.ts`;
const USE_PLACE = `${REACT}/hooks/internal/usePlace.ts`;
const USE_CLOCK = `${REACT}/hooks/internal/useClock.ts`;
const SAME_INPUT = `${REACT}/utils/isSameInput.ts`;

export const mutants = [
  // ---- Pressed twice.
  {
    name: "pressed twice, it happens twice",
    file: DEED,
    before: "if (running !== undefined) {\n      running.askers",
    after: "if (running !== undefined && false) {\n      running.askers",
  },
  {
    name: "the same thing in another order is another thing",
    file: FINGERPRINT,
    before: "      .sort()\n      .join();",
    after: "      .join();",
  },
  {
    name: "a number is the same as its text",
    file: FINGERPRINT,
    before:
      'return JSON.stringify(value);\n    }\n\n    if (typeof value === "bigint")',
    after: 'return value;\n    }\n\n    if (typeof value === "bigint")',
  },
  {
    name: "what comes from another realm is only the same as itself",
    file: `${CORE}/internal/isPlain.ts`,
    before: "Object.getPrototypeOf(prototype) === null",
    after: "prototype === Object.prototype",
  },
  {
    name: "a day of another realm is only the same as itself",
    file: `${CORE}/internal/isKind.ts`,
    before: "Object.prototype.toString.call(value) === `[object ${name}]`",
    after: "value instanceof { Date, Map, Set }[name]",
  },
  {
    name: "two files are one",
    file: FINGERPRINT,
    before: "if (isDeep && Object.keys(value).length > 0) {",
    after: "if (Object.keys(value).length >= 0) {",
  },
  {
    name: "a schema that makes something new each time makes it twice",
    file: NAME_RUN,
    before: '...describe("from", input), ',
    after: "",
  },
  {
    name: "a default that is written out is another thing",
    file: NAME_RUN,
    before: ', ...describe("for", read.value)',
    after: "",
  },
  {
    name: "one agent that gives up ends what a person began",
    file: ASKERS,
    before: "if (this.#waiting.size === 0) {",
    after: "if (this.#waiting.size >= 0) {",
  },
  {
    name: "whoever gives up when it is over aborts it",
    file: ASKERS,
    before: "      stop();\n    }",
    after: "    }",
  },
  {
    name: "whoever comes after everybody gave up waits for nothing",
    file: DEED,
    before:
      '    askers.signal.addEventListener("abort", () => {\n      visit.end(names, run);',
    after: '    askers.signal.addEventListener("abort", () => {',
  },
  {
    name: "whoever gave up before runs it anyway",
    file: DEED,
    before:
      '    if (signal.aborted) {\n      return { status: "refused" };\n    }\n\n    if (read.status',
    after: "    if (read.status",
  },
  {
    name: "an older run ends the newer one",
    file: VISIT,
    before: "(other) => other !== run,",
    after: "() => false,",
  },
  {
    name: "it runs only from the second moment on",
    file: DEED,
    before: "      visit.begin(names, run);\n    }",
    after:
      "      queueMicrotask(() => {\n        visit.begin(names, run);\n      });\n    }",
  },

  // ---- What can be done now.
  {
    name: "the first component wins",
    file: DEED,
    before: ".flatMap(({ run }) => run ?? [])\n        .at(-1)",
    after: ".flatMap(({ run }) => run ?? [])\n        .at(0)",
  },
  {
    name: "nobody is denied",
    file: JUDGE,
    before: 'if (may.is !== "yes") {',
    after: 'if (may.is === "unknown") {',
  },
  {
    name: "everything makes sense",
    file: JUDGE,
    before: 'if (fits.is !== "yes") {',
    after: 'if (fits.is === "unknown") {',
  },
  {
    name: "a rule that breaks says yes",
    file: JUDGE,
    before: 'return { is: "no", why: BROKEN };',
    after: 'return { is: "yes" };',
  },
  {
    name: "nobody knows who it is, and they may",
    file: JUDGE,
    before: "if (!person.isKnown) {\n    return",
    after:
      "if (!person.isKnown) {\n    person = { isKnown: true, who: undefined };\n  }\n\n  if (!person.isKnown) {\n    return",
  },
  {
    name: "whoever may not hears that it is not there",
    file: JUDGE,
    before: "    return { state: PERSON[may.is], why: may.why };",
    after:
      '    return run === undefined\n      ? { state: "absent" }\n      : { state: PERSON[may.is], why: may.why };',
  },
  {
    name: "code means what is selected",
    file: DEED,
    before:
      '(input: unknown = {}) => this.#run(entry, input, { from: "code" }),',
    after:
      '(input: object = {}) =>\n        this.#run(entry, this.#fill(entry, input), { from: "code" }),',
  },
  {
    name: "an agent means what is selected",
    file: DEED,
    before: "return this.#run(entry, input, way);",
    after: "return this.#run(entry, this.#fill(entry, Object(input)), way);",
  },
  {
    name: "a null hides what is selected",
    file: DEED,
    before: ".filter(([, value]) => value !== null && value !== undefined);",
    after: ".filter(([, value]) => value !== undefined);",
  },
  {
    name: "a field that is left open empties what is selected",
    file: DEED,
    before:
      "const given = listEntries(input).filter(([, value]) => value !== undefined);",
    after: "const given = listEntries(input);",
  },
  {
    name: "a strict input breaks from what else is selected",
    file: DEED,
    before: "([name]) => fields === null || fields.has(name),",
    after: "() => fields !== undefined,",
  },
  {
    name: "a field of only one of several shapes is no field",
    file: COLLECT_FIELDS,
    before: "allOf, anyOf, oneOf].flat()",
    after: "allOf, anyOf].flat()",
  },
  {
    name: "a schema that waits is taken as right",
    file: READ_VALUE,
    before: "if (answer instanceof Promise) {",
    after: "if (answer instanceof Promise && false) {",
  },
  {
    name: "a schema that broke is said to wait",
    file: READ_VALUE,
    before: 'answering.has(schema) ? "broken" : "waiting"',
    after: 'answering.has(schema) ? "waiting" : "waiting"',
  },

  // ---- Questions.
  {
    name: "nobody is asked about what is final",
    file: `${CORE}/rules/isAsked.ts`,
    before: 'kind === "final" || ',
    after: "",
  },
  {
    name: "an agent changes without a yes",
    file: DEED,
    before: "way.isAsked === true",
    after: "way.isAsked === undefined",
  },
  {
    name: "not looked at again after the answer",
    file: DEED,
    before: "const now = this.#judge(entry, read, this.#readPerson());",
    after: "const now = verdict;",
  },
  {
    name: "asked for somebody who is gone",
    file: QUESTIONS,
    before:
      "    if (signal.aborted) {\n      return Promise.resolve(false);\n    }\n\n",
    after: "",
  },
  {
    name: "the question of an agent that gave up stays",
    file: QUESTIONS,
    before: '      signal.addEventListener("abort", refuse);\n',
    after: "",
  },
  {
    name: "every answer is a yes",
    file: QUESTIONS,
    before: "resolve(isYes === true);",
    after: "resolve(true);",
  },
  {
    name: "whatever is not a no is a yes",
    file: QUESTIONS,
    before: "resolve(isYes === true);",
    after: "resolve(Boolean(isYes));",
  },
  {
    name: "nobody can be asked, and it waits for ever",
    file: QUESTIONS,
    before: "if (confirm === undefined && this.#drawers.size === 0) {",
    after: "if (confirm === undefined && this.#drawers.size < 0) {",
  },
  {
    name: "who draws is gone, and it waits for ever",
    file: QUESTIONS,
    before: "        if (this.#drawers.size === 0) {",
    after: "        if (this.#drawers.size < 0) {",
  },
  {
    name: "React comes back at once, and it was a no",
    file: QUESTIONS,
    before: "        if (this.#drawers.size === 0) {",
    after: "        if (this.#drawers.size >= 0) {",
  },
  {
    name: "a confirm that breaks leaves the question open",
    file: QUESTIONS,
    before: "            report(error);\n            refuse();",
    after: "            report(error);",
  },
  {
    name: "whoever brings the word of a person is not heard",
    file: DEED,
    before: "way.confirm ?? this.#options.confirm",
    after: "this.#options.confirm ?? way.confirm",
  },
  {
    name: "what code answers is drawn as well",
    file: QUESTIONS,
    before: "isDrawn: confirm === undefined",
    after: "isDrawn: true",
  },
  {
    name: "an agent brings the word of a person, and it is lost",
    file: TOOLS,
    before: "          confirm,\n",
    after: "",
  },
  {
    name: "the AI SDK is told that nobody has to be asked",
    file: TOOLS,
    before: 'const isWanted = trust === "ask";',
    after: 'const isWanted = trust === "read";',
  },

  // ---- Taking back.
  {
    name: "taken back twice",
    file: DEED,
    before: "if (going !== null) {",
    after: "if (going !== null && false) {",
  },
  {
    name: "an undo that failed cannot be tried again",
    file: DEED,
    before: "            going = null;",
    after: "",
  },
  {
    name: "an undo that failed is gone from the list",
    file: DEED,
    before:
      '      if (outcome.status === "done") {\n        visit.removeStep(step);\n      }',
    after: "      visit.removeStep(step);",
  },
  {
    name: "one is taken back, and every other one like it is forgotten",
    file: VISIT,
    before: "(other) => other !== step",
    after: "({ action }) => action !== step.action",
  },
  {
    name: "the next person takes back what the last one did",
    file: DEED,
    before: "    this.#visit = new Visit();\n    this.#questions",
    after: "    this.#questions",
  },
  {
    name: "the next person answers for the last one",
    file: DEED,
    before: "    this.#questions.refuseAll();\n",
    after: "",
  },
  {
    name: "a yes of the last person runs for the next one",
    file: DEED,
    before: "!isYes || signal.aborted || visit !== this.#visit",
    after: "!isYes || signal.aborted",
  },
  {
    name: "an undo that somebody kept works for the next person",
    file: DEED,
    before:
      "    const take = async (): Promise<Undone> => {\n      if (visit !== this.#visit) {",
    after:
      "    const take = async (): Promise<Undone> => {\n      if (visit !== this.#visit && false) {",
  },
  {
    name: "steps for ever",
    file: VISIT,
    before: ".slice(-LONGEST)",
    after: "",
  },

  // ---- The menu.
  {
    name: "the menu renders for nothing",
    file: KEEP_ROWS,
    before: "if (known !== undefined && isSame(known, row)) {",
    after: "if (known !== undefined && isSame(known, row) && false) {",
  },
  {
    name: "a row that stays runs the choice of before",
    file: KEEP_ROWS,
    before: "    one.input === other.input &&\n",
    after: "",
  },
  {
    name: "old rows while nobody listens",
    file: DEED,
    before: "if (!this.#isOld && this.#listeners.size > 0) {",
    after: "if (!this.#isOld) {",
  },
  {
    name: "old rows for whoever begins to listen",
    file: DEED,
    before:
      "      // Nobody heard what changed before.\n      this.#isOld = true;",
    after: "",
  },
  {
    name: "every look at the menu asks everything",
    file: DEED,
    before: "    this.#isOld = false;\n",
    after: "",
  },
  {
    name: "it watches for ever",
    file: DEED,
    before:
      "      for (const stop of this.#stopWatching) {\n        stop();\n      }",
    after: "",
  },
  {
    name: "whoever left twice was two",
    file: PILE,
    before: "    const box = { item };\n\n    this.#boxes.add(box);",
    after:
      "    const box =\n      Array.from(this.#boxes).find((one) => one.item === item) ?? { item };\n\n    this.#boxes.add(box);",
  },
  {
    name: "a choice is not taken",
    file: DEED,
    before: 'this.#run(entry, this.#fill(entry, input), { from: "menu" }),',
    after: 'this.#run(entry, this.#fill(entry), { from: "menu" }),',
  },
  {
    name: "one listener that breaks silences the others",
    file: DEED,
    before:
      "      try {\n        listener();\n      } catch (error) {\n        this.#report(error);\n      }",
    after: "      listener();",
  },
  {
    name: "everybody on a server is the same person",
    file: DEED,
    before: "who: () => who, watch: []",
    after: "watch: []",
  },

  // ---- The list.
  {
    name: "what is final has an undo",
    file: READ_ACTIONS,
    before: 'kind === "read" || kind === "final"',
    after: 'kind === "read"',
  },
  {
    name: "two tools with one name",
    file: READ_ACTIONS,
    before: "if (other !== undefined) {",
    after: "if (other !== undefined && false) {",
  },
  {
    name: "a number jumps to the front",
    file: READ_ACTIONS,
    before: "/^[a-z_][\\w-]*$/i",
    after: "/^\\w[\\w-]*$/i",
  },

  // ---- What grant decides.
  {
    name: "nobody knows yet, and it is a no",
    file: JUDGE,
    before: "return { is: may.status, why: findWords(may) };",
    after: 'return { is: "no", why: findWords(may) };',
  },
  {
    name: "nobody knows yet, and it is a yes",
    file: JUDGE,
    before: 'if (may.status === "yes") {',
    after: 'if (may.status !== "no") {',
  },
  {
    name: "nobody knows yet about the thing, and it runs",
    file: JUDGE,
    before: 'if (fits.is !== "yes") {',
    after: 'if (fits.is === "no") {',
  },
  {
    name: "words that break make a no of it",
    file: JUDGE,
    before:
      "      return explain(reason);\n    } catch (error) {\n      report(error);\n\n      return BROKEN;",
    after:
      "      return explain(reason);\n    } catch (error) {\n      throw error;",
  },
  {
    name: "an agent is shown what nobody knows yet",
    file: `${CORE}/agents/tools.ts`,
    before: 'if (state === "unclear") {',
    after: 'if (state === "absent") {',
  },
  {
    name: "a tool goes because nobody knows whether a call goes through",
    file: DEED,
    before: "return this.#look({ ...entry, action }, {}, this.#readPerson());",
    after: "return this.#look(entry, {}, this.#readPerson());",
  },
  {
    name: "an agent hears that there is no such tool, and nobody knows yet",
    file: `${CORE}/agents/mcp.ts`,
    before: "({ tool }) => tool.name === name,",
    after: '({ state, tool }) => tool.name === name && state !== "unclear",',
  },

  // ---- Agents.
  {
    name: "an agent sees what it may not do",
    file: TOOLS,
    before: 'if (state === "denied" || state === "absent") {',
    after: 'if (state === "absent") {',
  },
  {
    name: "read is not only read",
    file: TOOLS,
    before: '(trust === "read" && kind !== "read")',
    after: '(trust === "read" && kind === "final")',
  },
  {
    name: "without a word about trust, nobody is asked",
    file: TOOLS,
    before: '{ trust = "ask", from = "agent" }',
    after: '{ trust = "free", from = "agent" }',
  },
  {
    name: "without a word about trust, a server asks nobody",
    file: MCP,
    before: '{ trust = "ask" }',
    after: '{ trust = "free" }',
  },
  {
    name: "without a word about trust, a browser asks nobody",
    file: WEBMCP,
    before: '{ trust = "ask", context',
    after: '{ trust = "free", context',
  },
  {
    name: "an agent hears everything",
    file: CUT,
    before: "if (!isSaid && isForNobody(name)) {",
    after: "if (!isSaid && isForNobody(name) && false) {",
  },
  {
    name: "a loose schema names everything",
    file: DESCRIBED,
    before: "  if (!isRecord(part)) {\n    return false;\n  }\n",
    after:
      "  if (!isRecord(part)) {\n    return false;\n  }\n\n  if (isRecord(part)) {\n    return true;\n  }\n",
  },
  {
    name: "which of two shapes it is, is a guess",
    file: CUT,
    before: "if (loose.length !== 1) {",
    after: "if (loose.length < 1) {",
  },
  {
    name: "none of the shapes, and it goes out as it is",
    file: CUT,
    before: "if (loose.length !== 1) {",
    after: "if (loose.length > 1) {",
  },
  {
    name: "what follows in a list without a word about it goes out",
    file: CUT,
    before: "const isWhole = sure.some(",
    after: "const isWhole = named === 0 || sure.some(",
  },
  {
    name: "a list that hides what is in it goes out",
    file: CUT,
    before: "if (hidesItems(sure)) {",
    after: "if (hidesItems(sure) && false) {",
  },
  {
    name: "a list that is described somewhere else hides what is in it",
    file: CUT,
    before: "if (hidesItems(sure)) {",
    after: "if (sure.some((part) => hidesItems([part]))) {",
  },
  {
    name: "a reference that nobody finds names everything",
    file: FOLLOW,
    before:
      "    throw new Error(`Nobody finds ${JSON.stringify($ref)} in this schema.`);",
    after: "    return {};",
  },
  {
    name: "a field that has to be there may be missing",
    file: FITS,
    before: "readParts(required).some(isMissing)",
    after: "[].some(isMissing)",
  },
  {
    name: "a shape that forbids the rest is it anyway",
    file: FITS,
    before:
      "      if (additionalProperties === false) {\n        return isExcused(name);\n      }\n",
    after: "",
  },
  {
    name: "a child is a grown-up too",
    file: FITS_NUMBER,
    before: "    value >= readNumber(minimum, -Infinity) &&\n",
    after: "",
  },
  {
    name: "the first of two in a list is like the rest",
    file: FITS,
    before: "index < first.length ? first[index] : items",
    after: "items",
  },
  {
    name: "a record gives names that it does not allow",
    file: CUT,
    before: "isDescribed(additionalProperties) && isTaking(part, name)",
    after: "isDescribed(additionalProperties)",
  },
  {
    name: "a record beside others gives every name",
    file: CUT,
    before: "!records.some((part) => takes(part, name))",
    after: "false",
  },
  {
    name: "somebody beside a strict object proves what it refuses",
    file: "packages/core/src/agents/createFits.ts",
    before: "const isExcused = (name: string) =>\n      !isSure &&\n",
    after: "const isExcused = (name: string) =>\n",
  },
  {
    name: "a field that somebody names may have any name",
    file: "packages/core/src/agents/createFits.ts",
    before: "if (isMisnamed && (isSure || naming.length === 0)) {",
    after: "if (isMisnamed && naming.length === 0) {",
  },
  {
    name: "names with nothing but an expression are any names",
    file: "packages/core/src/agents/createFits.ts",
    before:
      "return (isSure ? surely : perhaps).fits({ json: name, was: name }, names);",
    after:
      "return (\n      !isDescribed(names) ||\n      (isSure ? surely : perhaps).fits({ json: name, was: name }, names)\n    );",
  },
  {
    name: "what follows after named fields is right, whatever is said about it",
    file: "packages/core/src/agents/createFits.ts",
    before:
      "(json === undefined || fits({ json, was: json }, additionalProperties))",
    after: "true",
  },
  {
    name: "a record with other names is the right shape",
    file: "packages/core/src/agents/createFits.ts",
    before:
      "if (isMisnamed && (isSure || naming.length === 0)) {\n        return isExcused(name)",
    after:
      "if (isMisnamed && (isSure || naming.length === 0)) {\n        return true",
  },
  {
    name: "a loose record is certainly not one with other names",
    file: FITS,
    before: "if (isOpen && !isTaken(name, part)) {\n        return true;",
    after:
      "if (isOpen && !isTaken(name, part)) {\n        return isExcused(name);",
  },
  {
    name: "a list may always have been an object",
    file: MAY_BE,
    before:
      '  readParts(required).every(\n    (name) => typeof name === "string" && name in value,\n  );',
    after: "  (required === undefined || readParts(required).length >= 0);",
  },
  {
    name: "a list is never an object, also for ArkType",
    file: `${CORE}/agents/mayHaveType.ts`,
    before: 'typeof value === "string" || mayBeObject(value, part)',
    after: 'typeof value === "string"',
  },
  {
    name: "whoever names a field of two in one knows all that is in it",
    file: CUT,
    before: "return [...own, ANYTHING];",
    after: "return own.length > 0 ? own : [ANYTHING];",
  },
  {
    name: "whoever lets a field through does not say so",
    file: CUT,
    before:
      "    if (own.length === 0 && letsMoreThrough(value, part)) {\n      return [ANYTHING];\n    }\n",
    after: "",
  },
  {
    name: "whoever lets one of a list through does not say so",
    file: CUT,
    before:
      "  if (letsMoreThrough(value, part)) {\n    return [ANYTHING];\n  }\n",
    after: "",
  },
  {
    name: "a record says nothing about a field that somebody beside names",
    file: CUT,
    before: "isTaking(part, name)) {\n      return [additionalProperties];",
    after: "isTaking(part, name)) {\n      return [];",
  },
  {
    name: "a loose record lets nothing through",
    file: THROUGH,
    before: "(propertyNames !== undefined ||\n",
    after: "(false ||\n",
  },
  {
    name: "whoever only refers to somebody lets everything through",
    file: THROUGH,
    before: "ELSEWHERE.some((keyword) => keyword in part)",
    after: "false",
  },
  {
    name: "what somebody beside says about all other fields makes it another shape",
    file: "packages/core/src/agents/mayBring.ts",
    before: 'isDescribed(part["additionalProperties"]) ||\n  ',
    after: "",
  },
  {
    name: "a side with a name of its own names nothing",
    file: NEIGHBOURS,
    before:
      "      ($ref !== undefined && isSomewhere(followRef($ref, root), isSo)) ||\n",
    after: "",
  },
  {
    name: "a side with shapes names nothing",
    file: NEIGHBOURS,
    before: ".some((one) => isSomewhere(one, isSo))",
    after: ".some(() => false)",
  },
  {
    name: "a price between two steps is one of them",
    file: FITS_NUMBER,
    before:
      "Number.isInteger(Number.parseFloat((value / step).toPrecision(15)))",
    after: "true",
  },
  {
    name: "how many fields there are does not matter",
    file: "packages/core/src/agents/createFits.ts",
    before: "    return hasRightSize(found, part, { isSure });",
    after: "    return true;",
  },
  {
    name: "a field that is `undefined` counts for nobody",
    file: "packages/core/src/agents/createFits.ts",
    before: "  return isRight(json) || isRight(was);",
    after: "  return isRight(json);",
  },
  {
    name: "a proof of a size does not look at what JSON has left out",
    file: "packages/core/src/agents/createFits.ts",
    before: "    return isRight(json) && isRight(was);",
    after: "    return isRight(json);",
  },
  {
    name: "an object of Valibot that leaves something out has changed nothing",
    file: "packages/core/src/agents/known/lookIntoValibot.ts",
    before: "  if (isSame && pipe.every(isLooking)) {",
    after: "  if (pipe.every(isLooking)) {",
  },
  {
    name: "any name at all is an expression for ArkType, and nobody can be asked",
    file: "packages/core/src/agents/known/nameRecords.ts",
    before: '  if (pattern === "") {',
    after: "  if (false) {",
  },
  {
    name: "a date of ArkType says nothing about the other fields",
    file: "packages/core/src/agents/isDescribed.ts",
    before: "    part[NOTE.untold] === true ||",
    after: "    false ||",
  },
  {
    name: "a list with twins is one without",
    file: FITS,
    before: 'part["uniqueItems"] !== true || !hasTwins(value)',
    after: "true",
  },
  {
    name: "a word that nobody reads proves a shape",
    file: FITS,
    before: "if (isSure && UNREAD.some((keyword) => keyword in part)) {",
    after: "if (false) {",
  },
  {
    name: "a word that nobody reads is a certain no",
    file: FITS,
    before: "if (isSure && UNREAD.some((keyword) => keyword in part)) {",
    after: "if (UNREAD.some((keyword) => keyword in part)) {",
  },
  {
    name: "a text that is too short proves a shape",
    file: FITS_TEXT,
    before: '    least >= readNumber(part["minLength"], 0) &&\n',
    after: "",
  },
  {
    name: "a text that is too long may still be right",
    file: FITS_TEXT,
    before: '    most <= readNumber(part["maxLength"], Infinity) &&\n',
    after: "",
  },
  {
    name: "a flag that nobody has written proves a shape",
    file: PATTERN,
    before: 'compile(pattern, "u") ??',
    after: 'compile(pattern, "ui") ??',
  },
  {
    name: "a list or a record that says only its type proves a shape",
    file: FITS,
    before: "(hidesContent(value, [part]) || hidesItems([part])) &&",
    after: "hidesItems([part]) &&",
  },
  {
    name: "a list that has to be longer than it says proves a shape",
    file: FITS,
    before: "(hidesContent(value, [part]) || hidesItems([part])) &&",
    after: "hidesContent(value, [part]) &&",
  },
  {
    name: "a part that leaves it to others proves nothing",
    file: FITS,
    before: '    part["type"] !== undefined;',
    after: "    true;",
  },
  {
    name: "a keyword that nobody knows names nothing, and all goes out",
    file: CUT,
    before: "      refuseUnknown(part);\n",
    after: "",
  },
  {
    name: "a name with a percent sign is an error",
    file: FIND_PART,
    before: "    return decodeURIComponent(step);\n  } catch {\n",
    after:
      "    return decodeURIComponent(step);\n  } catch (error) {\n    throw error;\n",
  },
  {
    name: "an anchor is the whole schema",
    file: FIND_PART,
    before: "!/^#(?:\\/|$)/.test(ref)",
    after: '!ref.startsWith("#")',
  },
  {
    name: "a selected thing that the input would refuse goes out",
    file: SELECTED,
    before: "json !== undefined && !isRefused(input, name, value)",
    after: "json !== undefined",
  },
  {
    name: "a list that nobody describes goes out",
    file: HIDES,
    before: "Array.isArray(value) ? ITEMS : FIELDS",
    after: "FIELDS",
  },
  {
    name: "an empty object that nobody describes says nothing",
    file: HIDES,
    before: "    Object.keys(value).length > 0 &&\n",
    after: "",
  },
  {
    name: "a record of anything is every record",
    file: "packages/core/src/agents/createFits.ts",
    before: "return (\n        hasNames(part) &&\n        (json === undefined",
    after: "return (\n        (json === undefined",
  },
  {
    name: "a field that is undefined is not there for anybody",
    file: FITS,
    before: "      ...Object.keys(origin),\n",
    after: "",
  },
  {
    name: "somebody who says no word proves the opposite",
    file: FITS,
    before: '["contains", "dependentRequired", "not"]',
    after: '["contains", "dependentRequired"]',
  },
  {
    name: "whoever says no word about a field names it",
    file: CUT,
    before: "schemas.some((about) => about !== ANYTHING)",
    after: "schemas.length > 0",
  },
  {
    name: "the rest of a list stays silent when it may be anything",
    file: CUT,
    before: "sure.some(({ items = false }) => items !== false)",
    after: "sure.some(({ items }) => isDescribed(items))",
  },
  {
    name: "what Effect caught is said to the agent",
    file: READ_VALUE,
    before: "if (broken !== undefined) {",
    after: "if (broken !== undefined && false) {",
  },
  {
    name: "what ArkType caught is said to the agent",
    file: READ_VALUE,
    before: "if (cause !== undefined && isSaid(cause, message)) {",
    after: "if (cause !== undefined && false) {",
  },
  {
    name: "why it is wrong gets lost, because something was caught",
    file: READ_VALUE,
    before: "if (cause !== undefined && isSaid(cause, message)) {",
    after: "if (cause !== undefined) {",
  },
  {
    name: "after the yes they change what it is about",
    file: DEED,
    before: "if (asked === null || nameValue(verdict.input) !== asked) {",
    after: "if (asked === null) {",
  },
  {
    name: "a yes for something that nobody can compare",
    file: DEED,
    before: "if (asked === null || nameValue(verdict.input) !== asked) {",
    after: "if (nameValue(verdict.input) !== asked) {",
  },
  {
    name: "tools come back after the end",
    file: PILE,
    before: "if (this.#boxes.has(box)) {",
    after: "if (this.#boxes.size >= 0) {",
  },
  {
    name: "a person waits for the answer to an agent",
    file: VISIT,
    before: "isAsked && run.confirm === confirm",
    after: "run.confirm === confirm",
  },
  {
    name: "one agent gets the no of another one",
    file: VISIT,
    before: "isAsked && run.confirm === confirm",
    after: "isAsked",
  },
  {
    name: "a yes does once more what goes on already",
    file: DEED,
    before: "if (other !== undefined) {",
    after: "if (other !== undefined && false) {",
  },
  {
    name: "a button turns while an agent only asks",
    file: DEED,
    before: "isAsked: isAsked({ kind: entry.action.kind, isWanted: false }),",
    after: "isAsked: true,",
  },
  {
    name: "what goes down too deep is thrown",
    file: NAME_VALUE,
    before: "    return null;",
    after: '    throw new Error("too deep");',
  },
  {
    name: "what changed while the menu was read is lost",
    file: DEED,
    before:
      "    this.#isOld = false;\n\n    const rows = keepRows(this.#rows, this.#createRows());\n",
    after:
      "    const rows = keepRows(this.#rows, this.#createRows());\n\n    this.#isOld = false;\n",
  },
  {
    name: "attack likes a list that says nothing about what is in it",
    file: OPEN_PARTS,
    before: "...(hasOpenItems(part) ? [`${path}[]`] : []),",
    after: "",
  },
  {
    name: "a result without output goes out",
    file: SAY,
    before: '  if (output === undefined) {\n    return { status: "done" };',
    after:
      '  if (output === undefined) {\n    return { status: "done", result: JSON.parse(JSON.stringify(result)) };',
  },
  {
    name: "a result that does not fit goes out",
    file: `${CORE}/agents/readResult.ts`,
    before:
      '  if (read.status === "wrong") {\n    return refuse(read.issues.join(", "));\n  }',
    after:
      '  if (read.status === "wrong") {\n    return { isHeard: true, result: JSON.parse(JSON.stringify(result)) };\n  }',
  },
  {
    name: "an agent hears what broke",
    file: SAY,
    before: "  return { status: outcome.status };",
    after: "  return { ...outcome };",
  },
  {
    name: "an agent hears whatever else is selected",
    file: SELECTED,
    before: "if (field !== name) {",
    after: "if (field !== name && false) {",
  },
  {
    name: "what cannot be told is told at each click",
    file: REPORT_ONCE,
    before: "if (ids.has(id)) {",
    after: "if (ids.has(id) && false) {",
  },
  {
    name: "an input that is no object is a tool",
    file: TELL_INPUT,
    before: 'if (type !== "object") {',
    after: 'if (type === "nothing") {',
  },
  {
    name: "the words of others are not marked",
    file: WEBMCP,
    before: "untrustedContentHint: isUntrusted",
    after: "untrustedContentHint: false",
  },
  {
    name: "the words of others are not marked for a server",
    file: TOOLS,
    before: "if (!isUntrusted) {",
    after: "if (!isUntrusted || true) {",
  },
  {
    name: "what is final looks harmless",
    file: MCP,
    before: 'destructiveHint: kind === "final"',
    after: "destructiveHint: false",
  },
  {
    name: "each click is told to the browser",
    file: WEBMCP,
    before: "if (latest === turn && !shown.has(tool.name)) {",
    after: "if (latest === turn) {",
  },
  {
    name: "a tool comes back when it ends while it shows one",
    file: WEBMCP,
    before: "if (latest === turn && !shown.has(tool.name)) {",
    after: "if (!shown.has(tool.name)) {",
  },
  {
    name: "an older list wins over a newer one",
    file: WEBMCP,
    before: "if (latest !== turn) {",
    after: "if (latest === null) {",
  },
  {
    name: "what the browser refused once is gone",
    file: WEBMCP,
    before: "        shown.delete(name);\n      }\n\n      report",
    after: "      }\n\n      report",
  },
  {
    name: "a no that comes late takes the newer tool",
    file: WEBMCP,
    before: "if (shown.get(name) === ending) {",
    after: "if (shown.has(name)) {",
  },
  {
    name: "tools stay when the rights go",
    file: WEBMCP,
    before:
      "        ending.abort();\n        shown.delete(name);\n      }\n    }",
    after: "        shown.delete(name);\n      }\n    }",
  },
  {
    name: "its question stays when the app closes",
    file: WEBMCP,
    before: "      running?.ending.abort();\n",
    after: "",
  },

  {
    name: "what can never be there may be there",
    file: FITS,
    before: "    if (isNever(part)) {",
    after: "    if (isNever(part) && false) {",
  },
  {
    name: "what somebody else has written for a value proves a shape",
    file: FITS,
    before: "return !isSure;",
    after: "return true;",
  },
  {
    name: "a map is a record",
    file: FITS,
    before: "      !isRefusedClass(part, origin) &&\n",
    after: "",
  },
  {
    name: "what only a class knows counts for nothing",
    file: FITS,
    before: "      ...hidden,\n",
    after: "",
  },
  {
    name: "a list that writes a text was never a list",
    file: FITS,
    before: " && !Array.isArray(was)",
    after: "",
  },
  {
    name: "an object of anything is empty for an agent",
    file: HIDES,
    before: "!hasFields(part) &&",
    after: 'part["properties"] === undefined &&',
  },

  {
    name: "what only the other shape names gets lost without a word",
    file: CUT,
    before: "    if (possible.some(isNaming)) {",
    after: "    if (possible.some(isNaming) && false) {",
  },
  {
    name: "whoever is named by a shape that may be is only looked for on top",
    file: CUT,
    before:
      "          possible: possible.flatMap((part) =>\n            listAbout(value, part, { name, isTaking: mayTake }),\n          ),",
    after: "          possible: [],",
  },
  {
    name: "a record has no word for what it takes",
    file: CUT,
    before: "additionalProperties !== false && !hasNames(part) &&",
    after: "false &&",
  },
  {
    name: "what follows in a list gets lost without a word",
    file: CUT,
    before: "    if (kept.length < value.length) {",
    after: "    if (kept.length < value.length && false) {",
  },

  // ---- What a library knows and does not write.
  {
    name: "a closed record takes what somebody beside it names",
    file: FITS,
    before: "(part[NOTE.closed] !== true &&\n",
    after: "(true &&\n",
  },
  {
    name: "a record gives what only somebody beside it has let through",
    file: CUT,
    before:
      "sure.some((one) => one !== part && mayBring(one, { name, value }));",
    after: "false;",
  },
  {
    name: "a record excuses itself",
    file: CUT,
    before: "one !== part && mayBring(one, { name, value })",
    after: "mayBring(one, { name, value })",
  },
  {
    name: "a record gives what only somebody beside it has named",
    file: CUT,
    before: "mayBring(one, { name, value })",
    after: "letsMoreThrough(value, one)",
  },
  {
    name: "a loose record takes every name for its own",
    file: CUT,
    before: "part[NOTE.loose] === true ||",
    after: "false ||",
  },
  {
    name: "a third of a price that no computer can count proves a shape",
    file: FITS_NUMBER,
    before: "    !isSure &&\n",
    after: "",
  },
  {
    name: "an odd number with sixteen digits is even, more or less",
    file: FITS_NUMBER,
    before: "    !(Number.isInteger(value) && Number.isInteger(step)) &&\n",
    after: "",
  },
  {
    name: "an emoji is one letter for everybody",
    file: FITS_TEXT,
    before: ": [value.length, letters];",
    after: ": [letters, value.length];",
  },
  {
    name: "an emoji proves that a text is long enough",
    file: FITS_TEXT,
    before: "? [letters, value.length]",
    after: "? [value.length, value.length]",
  },
  {
    name: "an emoji proves that a text is short enough",
    file: FITS_TEXT,
    before: "? [letters, value.length]",
    after: "? [letters, letters]",
  },
  {
    name: "a format that nobody reads proves a shape",
    file: FITS_TEXT,
    before: "if (isSure && isUnread(part)) {",
    after: "if (false) {",
  },
  {
    name: "any expression beside a format says all about it",
    file: FITS_TEXT,
    before:
      "(pattern === undefined || !WITH_PATTERN.some((one) => one === format))",
    after: "pattern === undefined",
  },
  {
    name: "a text in another writing proves a shape",
    file: FITS_TEXT,
    before: "  (contentEncoding !== undefined && pattern === undefined) ||\n",
    after: "",
  },
  {
    name: "a JSON in a text proves a shape",
    file: FITS_TEXT,
    before: "  contentMediaType !== undefined ||\n",
    after: "",
  },
  {
    name: "an expression that is older than Unicode is none",
    file: PATTERN,
    before: ' ?? compile(pattern, "")',
    after: "",
  },
  {
    name: "an expression with sets of letters is none",
    file: PATTERN,
    before: ' ?? compile(pattern, "v")',
    after: "",
  },
  {
    name: "every text is an address",
    file: ADDRESS,
    before: "    return false;",
    after: "    return true;",
  },
  {
    name: "how the app writes a date is lost",
    file: LEARN,
    before: "  return { ...written, ...Object.fromEntries<unknown>(notes) };",
    after: "  return asked;",
  },
  {
    name: "what an app says about a schema counts more than what the library says",
    file: LEARN,
    before: "  if (asked[NOTE.untold] !== true) {\n    return asked;\n  }\n\n",
    after: "",
  },
  {
    name: "the records beside named fields are lost",
    file: "packages/core/src/agents/known/learn.ts",
    before: "return { $defs, allOf: [named, ...others] };",
    after: "return learned;",
  },
  {
    name: "what a schema refers to is no longer at the top",
    file: LEARN,
    before: "return { $defs, allOf: [named, ...others] };",
    after: "return { allOf: [learned, ...others] };",
  },
  {
    name: "nobody reads the records in what an app has written",
    file: LEARN,
    before: "return learn(part, part);",
    after: "return part;",
  },
  {
    name: "a record in a record is lost",
    file: LEARN,
    before: "learnPart(one, findWritten(written, one), one)",
    after: "one",
  },
  {
    name: "what an app has written in a record is lost",
    file: LEARN,
    before: "learnPart(one, findWritten(written, one), one)",
    after: "learnPart(one, one, one)",
  },
  {
    name: "what an app has written is about the first record",
    file: LEARN,
    before: 'nameValue(one["propertyNames"]) === names',
    after: "true",
  },
  {
    name: "a note deeper down is lost",
    file: LEARN,
    before: "learnPart(part, written[name], asked[name])",
    after: "part",
  },
  {
    name: "a note in one of two shapes is lost",
    file: LEARN,
    before: "learnPart(one, before[index], after[index])",
    after: "one",
  },
  {
    name: "whatever may be anything or nothing is described",
    file: DESCRIBED,
    before: "readParts(union).every(isDescribed)",
    after: "readParts(union).some(isDescribed)",
  },
  {
    name: "a getter that answers nothing is not there",
    file: FITS,
    before: "(name) => name in origin,",
    after: "(name) => origin[name] !== undefined,",
  },
  {
    name: "what only a `toJSON` has written is a certain no for a strict shape",
    file: "packages/core/src/agents/createFits.ts",
    before: "(!(name in origin) ||\n        findChange",
    after: "(false ||\n        findChange",
  },

  {
    name: "a schema that cannot be written is asked again each time",
    file: DEED,
    before: "known === undefined ? listFields(action.input) : known;",
    after: "known ?? listFields(action.input);",
  },

  // ---- The tests that the library gives to others.
  {
    name: "attack trusts who says it only reads",
    file: TRY,
    before: 'action.kind === "read" && readState(app) !== before',
    after: 'action.kind === "read" && readState(app) === null',
  },
  {
    name: "attack trusts every undo",
    file: TRY,
    before: 'undone?.status === "done" && readState(app) !== before',
    after: 'undone?.status === "done" && readState(app) === null',
  },
  {
    name: "attack trusts every output",
    file: CHECK_RESULT,
    before: 'if (read.status === "wrong") {',
    after: 'if (read.status === "nothing") {',
  },
  {
    name: "attack does not read the keys",
    file: CHECK_WORDS,
    before: "if (other !== undefined) {",
    after: "if (other !== undefined && false) {",
  },
  {
    name: "attack likes an output that lets anything out",
    file: CHECK_AGENTS,
    before: "return listOpenParts(told.schema).map(",
    after: 'return listOpenParts({ type: "string" }).map(',
  },
  {
    name: "less strict is not more",
    file: COMPARE,
    before: "if (STRENGTH[after.kind] < STRENGTH[before.kind]) {",
    after: "if (STRENGTH[after.kind] > STRENGTH[before.kind]) {",
  },
  {
    name: "what agents hear more of is not said",
    file: COMPARE,
    before: "if (added.length > 0) {\n    return [more(",
    after: "if (added.length > 0) {\n    return [other(",
  },
  {
    name: "stress says that everything was tried",
    file: STRESS,
    before: "untouched: Array.from(untouched),",
    after: "untouched: [],",
  },
  {
    name: "stress waits for ever, and says nothing",
    file: LIFE,
    before: "      this.found.push(`This has no end: ${words}`);",
    after: "",
  },
  {
    name: "a story with everything that has nothing to do with it",
    file: SHORTEN,
    before: "        shortest = shorter;",
    after: "",
  },

  {
    name: "a button shows the keys from before, and the menu the chosen ones",
    file: DEED,
    before: "keys: this.#readKeys(entry),\n          icon: action.icon",
    after: "keys: action.keys ?? null,\n          icon: action.icon",
  },

  {
    name: "a text with two patterns may be anything",
    file: OPEN_PARTS,
    before: "(side) => side !== true && !(isRecord(side) && isOpen(side)),",
    after: "(side) => side !== true,",
  },
  {
    name: "nobody hears that an object names nothing",
    file: OPEN_PARTS,
    before: "    !hasFields(part) &&\n",
    after: '    part["properties"] === undefined &&\n',
  },

  // ---- React.
  {
    name: "every row renders because of one",
    file: `${REACT}/utils/isSameObject.ts`,
    before: "fields.length === Object.keys(other).length &&",
    after: "fields.length !== Object.keys(other).length &&",
  },
  {
    name: "a row that says something else does not render",
    file: `${REACT}/utils/isSameObject.ts`,
    before: "isSame(value, Reflect.get(other, name))",
    after: "value !== undefined",
  },
  {
    name: "nothing is the same as another field",
    file: `${REACT}/utils/isSameObject.ts`,
    before: "Object.hasOwn(other, name) &&",
    after: "",
  },
  {
    name: "a list that is written in a component is a new one each time",
    file: SAME_INPUT,
    before:
      "return isSameObject(one, other, (field, otherField) =>\n    isSameInput(field, otherField, depth + 1),\n  );",
    after: "return isSameObject(one, other);",
  },
  {
    name: "a button forgets an input of another realm on every render",
    file: SAME_INPUT,
    before: "Object.getPrototypeOf(prototype) === null",
    after: "prototype === Object.prototype",
  },
  {
    name: "a button forgets a day of another realm on every render",
    file: SAME_INPUT,
    before: 'Object.prototype.toString.call(value) === "[object Date]"',
    after: "value instanceof Date",
  },
  {
    name: "a button is about what it was about before",
    file: USE_ACTION,
    before: "own.look(kept));\n  }, [own, kept]);",
    after: "own.look(kept));\n  }, [own]);",
  },
  {
    name: "a button does it to what it was about before",
    file: USE_ACTION,
    before: "() => own.press(kept), [own, kept]",
    after: "() => own.press(kept), [own]",
  },
  {
    name: "a button looks at one and does another",
    file: USE_ACTION,
    before: "() => own.press(kept)",
    after: "() => own.press({})",
  },
  {
    name: "a button is about whoever the module knows",
    file: `${REACT}/utils/findHandle.ts`,
    before: "return found;",
    after: "return handle;",
  },
  {
    name: "a button of a list that is not there says nothing",
    file: `${REACT}/utils/findHandle.ts`,
    before: "if (!isSame(found, handle)) {",
    after: "if (!isSame(found, handle) && false) {",
  },
  {
    name: "nobody draws the question",
    file: `${REACT}/hooks/useQuestion.ts`,
    before: "useEffect(() => draw(), [draw]);",
    after: "",
  },
  {
    name: "whoever drew the question is never gone",
    file: `${REACT}/hooks/useQuestion.ts`,
    before: "useEffect(() => draw(), [draw]);",
    after: "useEffect(() => { draw(); }, [draw]);",
  },
  {
    name: "what is selected stays after the page",
    file: USE_LINE,
    before: "      line.leave(seat);\n",
    after: "",
  },
  {
    name: "what is selected is the first thing for ever",
    file: USE_LINE,
    before: "[line, seat, place, words]",
    after: "[line, seat, place]",
  },
  {
    name: "a dialog loses to the page that it is in",
    file: LINE,
    before: "position > before",
    after: "(before === 0 || position < before)",
  },
  {
    name: "a dialog that is always there loses to a page that came later",
    file: LINE,
    before: "    if (isUnclear()) {",
    after: "    if (isUnclear() && names.length === 0) {",
  },
  {
    name: "whoever renders once more keeps the old place",
    file: USE_PLACE,
    before: "place.renewal !== renewals",
    after: "false",
  },
  {
    name: "a new place is not told",
    file: USE_LINE,
    before: "[line, seat, place, words]",
    after: "[line, seat, words]",
  },
  {
    name: "what is hidden seems to stand before whatever comes later",
    file: PLACES,
    before: "    this.#pass = createPass();\n",
    after: "",
  },
  {
    name: "what waits again is still selected",
    file: USE_LINE,
    before: 'import { useLayoutEffect } from "react";',
    after: 'import { useEffect as useLayoutEffect } from "react";',
  },
  {
    name: "rows that select nothing make everybody listen",
    file: LINE,
    before: "if (hasChanged && !hasJoined && !hasLeft) {",
    after: "if (!hasJoined && !hasLeft) {",
  },
  {
    name: "rows that select nothing make each other render",
    file: LINE,
    before:
      "        isUnclear(seat, other) &&\n        listNames(words).some((name) => names.includes(name)),",
    after: "        isUnclear(seat, other),",
  },
  {
    name: "a new object on every render renders for ever",
    file: LINE,
    before: ".filter((name) => !before.includes(name));",
    after: ";",
  },
  {
    name: "somebody new is compared with a place from before",
    file: PLACES,
    before: "    seat.place = place;\n",
    after: "",
  },
  {
    name: "a dialog that opens loses to what code selected before",
    file: LINE,
    before: "      this.#close();\n    });",
    after: "    });",
  },
  {
    name: "a page that is shown again asks before it has a place",
    file: PLACES,
    before: "      this.#waiting.add(clock);\n      clock(this.#rounds);\n",
    after: "",
  },
  {
    name: "whoever comes back alone seems to have its place among the others",
    file: PLACES,
    before: "if (seat.isAsked && this.#listeners.has(seat)) {",
    after: "if (true) {",
  },
  {
    name: "two roots ask each other whenever one of them says something",
    file: UNCLEAR,
    before:
      "pass !== next && (pass.renewal === null || pass.renewal !== next.renewal)",
    after: "pass !== next",
  },
  {
    name: "somebody new is never compared",
    file: UNCLEAR,
    before: "(pass.renewal === null || pass.renewal !== next.renewal)",
    after: "pass.renewal !== next.renewal",
  },
  {
    name: "nobody knows who has answered",
    file: PLACES,
    before: "      place.pass.renewal = place.renewal;\n",
    after: "",
  },
  {
    name: "an old note comes again with something else that is new",
    file: LINE,
    before:
      "    this.#hear(fresh.length === 0 ? null : this.#announce(seat, fresh));",
    after:
      "    this.#hear(fresh.length === 0 ? null : this.#announce(seat, names));",
  },
  {
    name: "a hundred rows are a hundred selections",
    file: LINE,
    before: "        speech.told.add(this.#listening);\n\n        return;\n",
    after: "        speech.told.add(this.#listening);\n",
  },
  {
    name: "a dialog that closes takes the page with it",
    file: LINE,
    before: "          news.delete(name);\n",
    after: "          news.clear();\n",
  },
  {
    name: "a component does it with what it knew first",
    file: USE_ON,
    before: "    latest.current = brought;",
    after: "",
  },
  {
    name: "new choices do not come",
    file: USE_ON,
    before: "}, [deed, hasChoices, choices]);",
    after: "}, [deed, hasChoices]);",
  },

  {
    name: "whoever goes away when it is asked is asked for ever",
    file: PLACES,
    before: "if (misses >= PATIENCE) {",
    after: "if (false) {",
  },
  {
    name: "whoever comes back as somebody new is asked for ever",
    file: PLACES,
    before: "      seat.misses = Math.max(seat.misses, misses);\n",
    after: "",
  },
  {
    name: "whoever was closed early a few times loses its place for ever",
    file: PLACES,
    before: "      seat.misses = 0;\n",
    after: "",
  },
  {
    name: "whoever has still to answer is asked for ever",
    file: PLACES,
    before:
      "if (seat.isAsked && this.#listeners.has(seat)) {\n      place.pass.renewal = place.renewal;\n      seat.misses = 0;\n    }",
    after:
      "if (seat.isAsked && this.#listeners.has(seat)) {\n      place.pass.renewal = place.renewal;\n    }\n\n    seat.misses = 0;",
  },
  {
    name: "whoever is asked already is asked once more",
    file: UNCLEAR,
    before: "if (one.isAsked || other.isAsked) {",
    after: "if (false) {",
  },
  {
    name: "code of another Deed is taken for the component that speaks",
    file: LINE,
    before: "speech?.deed === this.#listening.deed &&",
    after: "speech !== null &&",
  },
  {
    name: "code that answers at once is taken for the component",
    file: LINE,
    before: "        speech.told.add(this.#listening);\n",
    after: "",
  },
  {
    name: "of two that nobody can compare the first one is heard",
    file: LINE,
    before: "other.seat.first - one.seat.first",
    after: "one.seat.first - other.seat.first",
  },
  {
    name: "whoever says nothing any more is still news",
    file: LINE,
    before: "        all?.delete(seat);\n",
    after: "",
  },

  {
    name: "whoever is not asked any more counts as one that still has to answer",
    file: PLACES,
    before: "        place.pass.renewal = this.renewals;\n",
    after: "",
  },

  // ---- Everybody waits until React is done.
  {
    name: "whoever goes away for something else is asked for it",
    file: PLACES,
    before: "const ROUNDS = 3;",
    after: "const ROUNDS = 1;",
  },
  {
    name: "whoever copies what is selected twice is asked too early",
    file: PLACES,
    before: "const ROUNDS = 3;",
    after: "const ROUNDS = 2;",
  },
  {
    name: "nobody waits until React is done",
    file: PLACES,
    before: "if (this.#waiting.size > 0) {",
    after: "if (false) {",
  },
  {
    name: "a round that is over ends the next one",
    file: PLACES,
    before: "if (round !== this.#rounds) {",
    after: "if (false) {",
  },
  {
    name: "a page that goes away while everybody waits is waited for, for ever",
    file: PLACES,
    before: "      this.finish(this.#rounds, clock);\n",
    after: "",
  },
  {
    name: "everybody is asked although it has become clear",
    file: PLACES,
    before: "    if (isUnclear) {\n      this.#ask();\n    }",
    after: "    this.#ask();",
  },
  {
    name: "one that is clear hides another one that is not",
    file: PLACES,
    before: "Array.from(this.#doubts.keys()).some((isTrue) =>",
    after: "Array.from(this.#doubts.keys()).every((isTrue) =>",
  },
  {
    name: "whoever goes away when it is asked is asked once more each time",
    file: PLACES,
    before: "        seat.misses += 1;\n",
    after: "",
  },
  {
    name: "whoever goes away by itself loses its patience",
    file: PLACES,
    before: "      if (seat.isAsked) {\n        seat.misses += 1;\n      }",
    after: "      seat.misses += 1;",
  },
  {
    name: "whoever has come long ago inherits from everybody who goes",
    file: PLACES,
    before: "    this.#came = [];\n",
    after: "",
  },
  {
    name: "nobody notes when somebody went away",
    file: PLACES,
    before: "      seat.leftAfter = this.#position;\n",
    after: "",
  },
  {
    name: "of two that are gone the last one counts",
    file: PLACES,
    before: "Math.max(seat.misses, misses)",
    after: "misses",
  },
  {
    name: "whoever is new inherits from somebody who was there until now",
    file: PLACES,
    before: "    if (leftAfter === this.#position) {\n",
    after: "    if (false) {\n",
  },
  {
    name: "nobody inherits anything",
    file: USE_PLACE,
    before: "      tree.forget(seat);\n",
    after: "",
  },
  {
    name: "nobody says that React is done",
    file: USE_CLOCK,
    before: "    tree.finish(round, setRound);\n",
    after: "",
  },
  {
    name: "a provider counts only once it has been asked",
    file: USE_CLOCK,
    before: "  useLayoutEffect(() => tree.start(setRound), []);\n",
    after: "",
  },
  {
    name: "each row looks at all others for each of them",
    file: LINE,
    before: "[name, words.get(name)]",
    after: "[name, this.#readLast(name)]",
  },

  // ---- The command.
  {
    name: "a lock that is out of date is fine",
    file: `${CLI}/commands/lock.ts`,
    before: "isFine: false",
    after: "isFine: true",
  },
  {
    name: "nobody sees which line gives agents more",
    file: `${CLI}/commands/lock.ts`,
    before: 'mark: "!"',
    after: 'mark: " "',
  },
  {
    name: "a stress that broke something is fine",
    file: `${CLI}/commands/stress.ts`,
    before: "isFine: report.broken === null",
    after: "isFine: true",
  },
  {
    name: "a stress cannot be lived again",
    file: `${CLI}/commands/stress.ts`,
    before:
      "      ...(flags.seed !== undefined && { seed: readCount(flags.seed) }),\n",
    after: "",
  },
  {
    name: "an attack that found something is fine",
    file: `${CLI}/commands/attack.ts`,
    before: "isFine: false",
    after: "isFine: true",
  },
  {
    name: "a person who says no to a client says yes",
    file: `${CLI}/internal/createServer.ts`,
    before: ' && said.action === "accept"',
    after: "",
  },
  {
    name: "an agent gets more trust than somebody typed",
    file: `${CLI}/internal/createServer.ts`,
    before: "mcp(deed, { trust })",
    after: 'mcp(deed, { trust: trust && "free" })',
  },
  {
    name: "a flag of another command is looked over",
    file: `${CLI}/runCli.ts`,
    before: "words.length > 0 || isStrange",
    after: "words.length > 0",
  },
  {
    name: "a title gives orders to the terminal",
    file: `${CLI}/runCli.ts`,
    before: "terminal.say(clean(line));",
    after: "terminal.say(line);",
  },
  {
    name: "a character is lost in the JSON of the command",
    file: `${CLI}/internal/writeJson.ts`,
    before: ".replaceAll(ORDERS, escape)",
    after: "",
  },
  {
    name: "what the app logs stands between the answers",
    file: `${CLI}/internal/createTerminal.ts`,
    before: "new Console(process.stderr, process.stderr)",
    after: "new Console(process.stdout, process.stderr)",
  },
  {
    name: "the lock lies where somebody stands",
    file: `${CLI}/internal/createTerminal.ts`,
    before: "createLock(path.dirname(file))",
    after: "createLock(folder)",
  },
  {
    name: "what a library makes something else of proves a shape",
    file: "packages/core/src/agents/createFits.ts",
    before: 'if (isSure) {\n      return answer === "takes";',
    after: 'if (isSure) {\n      return answer !== "refuses";',
  },

  {
    name: "a shape that a library takes and changes is another one",
    file: "packages/core/src/agents/createFits.ts",
    before: 'if (answer === "takes" || answer === "changes") {',
    after: 'if (answer === "takes") {',
  },
  {
    name: "what a library has refused may be right all the same",
    file: "packages/core/src/agents/createFits.ts",
    before:
      'answer === "refuses" &&\n      (!isRecord(found.was) || isOnItsOwn(part, beside))',
    after: "false",
  },
  {
    name: "what a library has refused because of somebody beside it is wrong",
    file: "packages/core/src/agents/createFits.ts",
    before:
      'answer === "refuses" &&\n      (!isRecord(found.was) || isOnItsOwn(part, beside))',
    after: 'answer === "refuses"',
  },

  {
    name: "what a library changes after its checks has to be one certain value",
    file: "packages/core/src/agents/createFits.ts",
    before: 'const isChanged = findChange(part) === "any";',
    after: "const isChanged = false;",
  },
  {
    name: "half of a whole number is another shape",
    file: "packages/core/src/agents/createFits.ts",
    before: 'type === "integer" ? "number" : type',
    after: "type",
  },
  {
    name: "what a library fills in was there before",
    file: "packages/core/src/agents/createFits.ts",
    before: 'return library.ask(resolve(about), undefined) !== "refuses";',
    after: "return false;",
  },
  {
    name: "a record asks for every name",
    file: "packages/core/src/agents/createFits.ts",
    before: "!readParts(required).includes(name)) {\n      return true;",
    after: "!readParts(required).includes(name)) {\n      return false;",
  },
  {
    name: "what a record asks for is always there",
    file: FITS,
    before:
      "    if (naming.length === 0 && !readParts(required).includes(name)) {\n      return true;\n    }\n",
    after:
      "    if (naming.length === 0) {\n      return !readParts(required).includes(name);\n    }\n",
  },
  {
    name: "whether a record may miss a value of its own is anybody's guess",
    file: FITS,
    before: "const [about = additionalProperties] = naming;",
    after: "const [about] = naming;",
  },
  {
    name: "a field that somebody beside has filled in makes it another shape",
    file: "packages/core/src/agents/createFits.ts",
    before: "      if (isFilled(name)) {\n        return true;\n      }\n\n",
    after: "",
  },
  {
    name: "a field that only stands beside is said to be filled in",
    file: "packages/core/src/agents/createFits.ts",
    before: 'findChange(one) !== "none" &&',
    after: "true &&",
  },
  {
    name: "a field of whoever changes everything has to be named",
    file: "packages/core/src/agents/createFits.ts",
    before: 'findChange(part) === "any" ||',
    after: "false ||",
  },
  {
    name: "somebody who only lets a field through may have changed it",
    file: "packages/core/src/agents/createFits.ts",
    before: "return PASSING;",
    after: "return SOMEBODY;",
  },
  {
    name: "a part that refers to another one has no library",
    file: "packages/core/src/agents/createFits.ts",
    before: "return resolve(followRef($ref, root));",
    after: "return part;",
  },
  {
    name: "what a library knows better counts as JSON Schema says it",
    file: "packages/core/src/agents/createFits.ts",
    before: 'look === "loosely" || (library !== undefined && !isSure)',
    after: 'look === "loosely"',
  },
  {
    name: "nothing in a list keeps an answer back",
    file: "packages/core/src/agents/createFits.ts",
    before: "isOther(found) && !(isLoose && isText(found))",
    after: "false",
  },
  {
    name: "a date is a text",
    file: "packages/core/src/agents/createFits.ts",
    before:
      "if (isOther(found) && !(isLoose && isText(found))) {\n      return !isSure;",
    after:
      "if (isOther(found) && !(isLoose && isText(found))) {\n      return true;",
  },
  {
    name: "a date that became a text makes it another shape",
    file: "packages/core/src/agents/createFits.ts",
    before: "return mayHaveType(json, part);",
    after: 'return hasType(json, part["type"]);',
  },
  {
    name: "of two together each has to be all",
    file: "packages/core/src/agents/mayBring.ts",
    before: "listNaming(part, name).length > 0 ||\n  ",
    after: "",
  },
  {
    name: "what somebody beside lets through makes it another shape",
    file: "packages/core/src/agents/mayBring.ts",
    before: " ||\n  letsMoreThrough(value, part);",
    after: ";",
  },
  {
    name: "what is in a field is not there because of somebody beside",
    file: "packages/core/src/agents/createFits.ts",
    before: "if (isSure || beside.length === 0) {",
    after: "if (true) {",
  },
  {
    name: "two objects that a library writes as one let nothing through",
    file: "packages/core/src/agents/createFits.ts",
    before: "isMute(library) && isJoined(part) ? [...beside, part] : beside,",
    after: "beside,",
  },
  {
    name: "each step into an answer in an answer asks twice as often",
    file: "packages/core/src/agents/createFits.ts",
    before: "all.get(part) ?? check(found, part, beside)",
    after: "check(found, part, beside)",
  },
  {
    name: "beside somebody each step asks twice as often",
    file: "packages/core/src/agents/createFits.ts",
    before: "[NOBODY, SOMEBODY, PASSING].map((beside)",
    after: "[NOBODY].map((beside)",
  },
  {
    name: "a schema that says nothing proves a shape",
    file: "packages/core/src/agents/createFits.ts",
    before: "if (isSure && !isDescribed(about)) {",
    after: "if (false) {",
  },
  {
    name: "what JSON has left out is missing for certain",
    file: "packages/core/src/agents/createFits.ts",
    before: "(isSure || !names.has(name)) &&",
    after: "true &&",
  },
  {
    name: "JSON has made something else of what can never be there",
    file: "packages/core/src/agents/createFits.ts",
    before: "(was === undefined || !isNever(about))",
    after: "true",
  },
  {
    name: "one of two is right although the other may be",
    file: "packages/core/src/agents/createFits.ts",
    before:
      "(oneOf === undefined || !isSure || isOnlyOne(found, oneOf, beside)) &&\n",
    after: "true &&\n",
  },
  {
    name: "one of two is right as long as only one has a proof",
    file: FITS,
    before: "readLooks().perhaps.fits(found, shape, beside)",
    after: "readLooks().surely.fits(found, shape, beside)",
  },
  {
    name: "a loose record that takes a name only perhaps refuses it",
    file: FITS,
    before:
      "(isSure ? perhaps : surely).fits(\n      { json: name, was: name },\n      propertyNames,",
    after:
      "perhaps.fits(\n      { json: name, was: name },\n      propertyNames,",
  },
  {
    name: "a loose record proves a name that it only may take",
    file: FITS,
    before:
      "(isSure ? perhaps : surely).fits(\n      { json: name, was: name },\n      propertyNames,",
    after:
      "surely.fits(\n      { json: name, was: name },\n      propertyNames,",
  },
  {
    name: "a name that only may be right proves a record",
    file: "packages/core/src/agents/createFits.ts",
    before:
      "(isSure ? surely : perhaps).fits({ json: name, was: name }, names)",
    after: "perhaps.fits({ json: name, was: name }, names)",
  },
  {
    name: "a list is never an object for whoever may be right",
    file: "packages/core/src/agents/createFits.ts",
    before: "(!isSure && mayBeObject(json, part) &&",
    after: "(false &&",
  },
  {
    name: "a shape that it is not names something too",
    file: "packages/core/src/agents/createCut.ts",
    before:
      "const sure = shapes.filter((shape) => surely.fits(found, shape, beside));",
    after: "const sure = shapes;",
  },
  {
    name: "a shape that the library refused names something too",
    file: "packages/core/src/agents/createCut.ts",
    before:
      "const loose = shapes.filter((shape) => loosely.fits(found, shape, beside));",
    after: "const loose = shapes.slice(0, 1);",
  },
  {
    name: "a list goes out where an object was named",
    file: "packages/core/src/agents/createCut.ts",
    before: "      refuseOther(json, part);\n",
    after: "",
  },
  {
    name: "an object that nobody describes goes out",
    file: "packages/core/src/agents/createCut.ts",
    before: "if (hidesContent(json, sure)) {",
    after: "if (false) {",
  },
  {
    name: "a shape in a list that may be another one is not looked for",
    file: "packages/core/src/agents/createCut.ts",
    before:
      "possible: possible.flatMap((part) =>\n            listAboutItem(value, part, index),\n          ),",
    after: "possible: [],",
  },
  {
    name: "each shape that may be counts, whether it fits or not",
    file: "packages/core/src/agents/createCut.ts",
    before:
      "readParts(keyword).filter((shape) => perhaps.fits(found, shape, beside));",
    after: "readParts(keyword);",
  },
  {
    name: "a loose record gives a name that it only may take",
    file: CUT,
    before: "(isOpen ? surely : names).fits(",
    after: "names.fits(",
  },
  {
    name: "a record beside a loose one believes what is written about its names",
    file: CUT,
    before: "(isOpen ? surely : names).fits(",
    after: "(isOpen ? createFits({ root }).surely : names).fits(",
  },
  {
    name: "what a field was before is lost on the way down",
    file: "packages/core/src/agents/createCut.ts",
    before: "cut({ json: field, was: origin[name] }, about)",
    after: "cut({ json: field, was: field }, about)",
  },
  {
    name: "what one of a list was before is lost on the way down",
    file: "packages/core/src/agents/createCut.ts",
    before: "{ json, was: origin[index] },",
    after: "{ json, was: json },",
  },
  {
    name: "two objects that a library writes as one are asked as one",
    file: "packages/core/src/agents/createCut.ts",
    before: "isMute(library) && isJoined(part)",
    after: "isJoined(part)",
  },
  {
    name: "two objects are only written as one when neither describes the rest",
    file: "packages/core/src/agents/isJoined.ts",
    before:
      "(additionalProperties === undefined || isDescribed(additionalProperties))",
    after: "additionalProperties === undefined",
  },
  {
    name: "what one of two objects says about the rest is forgotten",
    file: CUT,
    before: "return [...own, ANYTHING];",
    after: "return [...listNaming(part, field.name), ANYTHING];",
  },
  {
    name: "a library that cannot be asked writes two objects as two",
    file: "packages/core/src/agents/known/isMute.ts",
    before: "library === undefined || library === SILENT;",
    after: "library === undefined;",
  },
  {
    name: "what a library that cannot be asked writes about a name is forgotten",
    file: CUT,
    before: "library === SILENT ? createFits({ root }).surely : perhaps;",
    after: "perhaps;",
  },
  {
    name: "an expression that nobody can ask about is read as it is written",
    file: "packages/core/src/agents/known/createSources.ts",
    before: "const named = mapParts(root, nameRecords);",
    after: "const named = root;",
  },
  {
    name: "nobody hears that something is around a schema",
    file: CUT,
    before: "library === SILENT ? UNASKED : UNCLEAR",
    after: "UNCLEAR",
  },
  {
    name: "a record that nobody can ask is never a loose one",
    file: FITS,
    before: "part[NOTE.loose] === true || (isLoose && isMute(library));",
    after: "part[NOTE.loose] === true;",
  },
  {
    name: "a wrong name is a certain no for a library that nobody knows",
    file: FITS,
    before: "part[NOTE.loose] === true || (isLoose && isMute(library));",
    after: "part[NOTE.loose] === true || library === SILENT;",
  },
  {
    name: "a record that nobody can ask takes a name because it is written",
    file: FITS,
    before:
      "(isSure ? perhaps : surely).fits(\n      { json: name, was: name },\n      propertyNames,",
    after:
      "(isSure ? perhaps : createFits({ root }).surely).fits(\n      { json: name, was: name },\n      propertyNames,",
  },
  {
    name: "whatever writes itself is known",
    file: "packages/core/src/agents/findOrigin.ts",
    before: "!isRecord(json) || !isRecord(was) || !isAlike(json, was)",
    after: "!isRecord(json) || !isRecord(was)",
  },
  {
    name: "a selected row goes out whole",
    file: "packages/core/src/agents/readSelected.ts",
    before: "return createCut(known)(found, [{ anyOf: wanted }]);",
    after: "return found.json;",
  },
  {
    name: "a selected thing that fits only loosely goes out",
    file: "packages/core/src/agents/readSelected.ts",
    before:
      "const wanted = shapes.filter((shape) => perhaps.fits(found, shape));",
    after: "const wanted = shapes;",
  },
  {
    name: "a selected thing that is only no certain no goes out",
    file: "packages/core/src/agents/readSelected.ts",
    before: "const { perhaps } = createFits(known);",
    after: "const { loosely: perhaps } = createFits(known);",
  },
  {
    name: "a tree refers to the whole answer",
    file: "packages/core/src/agents/tellAnswer.ts",
    before: "$ref: `#/properties/result${$ref.slice(1)}`",
    after: "$ref",
  },
  {
    name: "an agent reads what only Deed knows",
    file: "packages/core/src/agents/tellSchema.ts",
    before: "      schema: written,\n",
    after: "      schema: know(schema, side, written).root,\n",
  },
  {
    name: "nobody asks a library for what it does not write",
    file: "packages/core/src/agents/tellSchema.ts",
    before: "if (ask === undefined) {",
    after: 'if (side === "output" || ask === undefined) {',
  },
  {
    name: "a library that takes no options cannot be told",
    file: "packages/core/src/agents/tellSchema.ts",
    before: "    return { root: written, library: SILENT };",
    after: '    throw new Error("It takes no options.");',
  },
  {
    name: "what a library that takes no options has written is a proof",
    file: "packages/core/src/agents/tellSchema.ts",
    before: "    return { root: written, library: SILENT };",
    after: "    return { root: written };",
  },
  {
    name: "a result is read as the agent reads it",
    file: "packages/core/src/agents/readResult.ts",
    before: "createCut(told.known)(found, [told.known.root])",
    after: "createCut({ root: told.schema })(found, [told.schema])",
  },
  {
    name: "the selection is read as the agent reads it",
    file: TOOLS,
    before: "known: input.known }",
    after: "known: { root: input.schema } }",
  },
  {
    name: "an expression that nobody can read takes everything",
    file: "packages/core/src/agents/fitsText.ts",
    before: "readPattern(pattern)?.test(value) === true",
    after: "readPattern(pattern)?.test(value) !== false",
  },
  {
    name: "a value in a schema is a schema too",
    file: "packages/core/src/agents/listInside.ts",
    before: "KEYWORDS.values.includes(keyword) || !isRecord(value)",
    after: "!isRecord(value)",
  },
  {
    name: "a library that breaks has refused it",
    file: "packages/core/src/agents/known/askSchema.ts",
    before: '  if (read.status !== "right") {\n    return "unclear";',
    after: '  if (read.status !== "right") {\n    return "refuses";',
  },
  {
    name: "whatever a library makes of a value, it takes it",
    file: "packages/core/src/agents/known/askSchema.ts",
    before: '  return "changes";',
    after: '  return "takes";',
  },
  {
    name: "a list of another length is the same list",
    file: "packages/core/src/agents/known/isKept.ts",
    before: "before.length === after.length &&",
    after: "true &&",
  },
  {
    name: "what is in a field may be another one afterwards",
    file: "packages/core/src/agents/known/isKept.ts",
    before: "isKept(before[name], one)",
    after: "name in before",
  },
  {
    name: "a library that does not answer has said no",
    file: "packages/core/src/agents/known/SILENT.ts",
    before: 'ask: () => "unclear"',
    after: 'ask: () => "refuses"',
  },
  {
    name: "a library that does not answer has said yes",
    file: "packages/core/src/agents/known/SILENT.ts",
    before: 'ask: () => "unclear"',
    after: 'ask: () => "takes"',
  },
  {
    name: "without a library a kind tells nothing apart",
    file: "packages/core/src/agents/known/SILENT.ts",
    before: 'findChange: () => "filled"',
    after: 'findChange: () => "any"',
  },
  {
    name: "an app that asks nobody has a library that knows everything",
    file: "packages/core/src/agents/known/createSources.ts",
    before: "if (sources.length === 0) {",
    after: "if (false) {",
  },
  {
    name: "whoever makes a number of a text refuses that number for certain",
    file: "packages/core/src/agents/known/createSources.ts",
    before: 'if (answer === "refuses" && findChange(part) !== "none") {',
    after: "if (false) {",
  },
  {
    name: "what goes in has been changed already",
    file: "packages/core/src/agents/known/createSources.ts",
    before: 'side === "input" ? "none" : change',
    after: "change",
  },
  {
    name: "what is in a value that was replaced is as it was",
    file: "packages/core/src/agents/known/createSources.ts",
    before: 'visit(one, isAsItWas ? "none" : change);',
    after: 'visit(one, "none");',
  },
  {
    name: "a change to a field is a change to all of its neighbours",
    file: "packages/core/src/agents/known/createSources.ts",
    before: 'change === "inside" || one === propertyNames',
    after: "one === propertyNames",
  },
  {
    name: "whoever refers to a part does nothing to it",
    file: "packages/core/src/agents/known/createSources.ts",
    before: "visit(followRef($ref, root), change);",
    after: 'visit(followRef($ref, root), "none");',
  },
  {
    name: "the first one who looks at a part says what happened to it",
    file: "packages/core/src/agents/known/createSources.ts",
    before: "if (known !== undefined && !isMore(change, known)) {",
    after: "if (known !== undefined) {",
  },
  {
    name: "what somebody around has done is forgotten",
    file: "packages/core/src/agents/known/createSources.ts",
    before: "isMore(above, own) ? above : own",
    after: "own",
  },
  {
    name: "nobody hears that a wrapped schema fills something in",
    file: "packages/core/src/agents/known/createLookup.ts",
    before:
      '    if (same.includes("filled")) {\n      return "filled";\n    }\n',
    after: "",
  },
  {
    name: "nobody hears that a wrapped schema changes something",
    file: "packages/core/src/agents/known/createLookup.ts",
    before: '    if (same.includes("any")) {\n      return "any";\n    }\n',
    after: "",
  },
  {
    name: "nobody hears that something changes in a field",
    file: "packages/core/src/agents/known/createLookup.ts",
    before: "[...same, ...deeper].some(",
    after: "same.some(",
  },
  {
    name: "an address of Zod is as it was, wherever it was measured",
    file: "packages/core/src/agents/known/lookIntoZod.ts",
    before: "return index === 0;",
    after: "return true;",
  },
  {
    name: "a function that may change a value of Zod only looks",
    file: "packages/core/src/agents/known/lookIntoZod.ts",
    before: '(check === "custom" && fn !== undefined)',
    after: 'check === "custom"',
  },
  {
    name: "Zod trims a text, and nobody hears of it",
    file: "packages/core/src/agents/known/lookIntoZod.ts",
    before: "if (coerce || !all.every(isLooking)) {",
    after: "if (coerce) {",
  },
  {
    name: "Zod makes a number of a text, and nobody hears of it",
    file: "packages/core/src/agents/known/lookIntoZod.ts",
    before: "if (coerce || !all.every(isLooking)) {",
    after: "if (!all.every(isLooking)) {",
  },
  {
    name: "Zod puts a value there, and nobody hears of it",
    file: "packages/core/src/agents/known/lookIntoZod.ts",
    before: '  if (FILLING.includes(type)) {\n    return "filled";\n  }\n',
    after: "",
  },
  {
    name: "what comes out of a pipe of Zod goes into it again",
    file: "packages/core/src/agents/known/lookIntoZod.ts",
    before: 'if (type === "pipe" || !inclusive) {',
    after: "if (!inclusive) {",
  },
  {
    name: "one of two of Zod is the only one afterwards as well",
    file: "packages/core/src/agents/known/lookIntoZod.ts",
    before: 'if (type === "pipe" || !inclusive) {',
    after: 'if (type === "pipe") {',
  },
  {
    name: "a schema that nobody knows changes nothing",
    file: "packages/core/src/agents/known/lookIntoZod.ts",
    before: '  return "any";\n};',
    after: '  return "none";\n};',
  },
  {
    name: "nobody looks into a lazy one of Zod",
    file: "packages/core/src/agents/known/lookIntoZod.ts",
    before: "...listSchemas(innerType, isZod),",
    after: "",
  },
  {
    name: "nobody looks into what a schema of Zod has in it",
    file: "packages/core/src/agents/known/lookIntoZod.ts",
    before: "      return listSchemas(value, isZod);\n    }),\n  };",
    after: "      return [];\n    }),\n  };",
  },
  {
    name: "of a list of schemas none is a schema",
    file: "packages/core/src/agents/known/listSchemas.ts",
    before: "return Object.values(value).filter(isOne);",
    after: "return [];",
  },
  {
    name: "what an app says about a schema of Zod is what it checks",
    file: "packages/core/src/agents/known/knowZod.ts",
    before: "metadata: { get: () => undefined },",
    after: "",
  },
  {
    name: "an object of Zod is said to refuse what it leaves out",
    file: "packages/core/src/agents/known/knowZod.ts",
    before: 'if (def.type === "object" && def.catchall === undefined) {',
    after: "if (false) {",
  },
  {
    name: "a strict object of Zod is said to take everything",
    file: "packages/core/src/agents/known/knowZod.ts",
    before: 'if (def.type === "object" && def.catchall === undefined) {',
    after: 'if (def.type === "object") {',
  },
  {
    name: "a loose record of Zod refuses other names",
    file: "packages/core/src/agents/known/knowZod.ts",
    before: "jsonSchema[NOTE.loose] = true;",
    after: "",
  },
  {
    name: "a loose record of Zod says nothing about its values",
    file: "packages/core/src/agents/known/knowZod.ts",
    before: 'jsonSchema["additionalProperties"] = value;',
    after: "",
  },
  {
    name: "the names of a loose record of Zod lose their schema",
    file: "packages/core/src/agents/known/knowZod.ts",
    before: "if (isRecord(patternProperties)) {",
    after: "if (false) {",
  },
  {
    name: "a number in the name of a record is a text",
    file: "packages/core/src/agents/known/askName.ts",
    before: "String(number) !== name",
    after: "true",
  },
  {
    name: "a text that is no number names a field all the same",
    file: "packages/core/src/agents/known/askName.ts",
    before: "String(number) !== name",
    after: "Number.isNaN(number)",
  },
  {
    name: "nobody asks Zod about the names of a record",
    file: "packages/core/src/agents/known/knowZod.ts",
    before: 'jsonSchema["propertyNames"] = names;',
    after: "",
  },
  {
    name: "whoever fills a record in decides which names are its own",
    file: "packages/core/src/agents/known/createSources.ts",
    before: 'change === "inside" || one === propertyNames',
    after: 'change === "inside"',
  },
  {
    name: "a name that somebody has added afterwards only may be one of a record",
    file: CUT,
    before: 'library?.findChange(part) === "any" ||',
    after: "",
  },
  {
    name: "a record that was filled in with other names is another shape",
    file: "packages/core/src/agents/createFits.ts",
    before: '(!isSure && findChange(part) === "filled")',
    after: "false",
  },
  {
    name: "half of a whole number is another shape where nobody can ask",
    file: "packages/core/src/agents/createFits.ts",
    before: "if (!isChanged && library !== SILENT) {",
    after: "if (!isChanged) {",
  },
  {
    name: "where nobody can ask, certain values tell nothing apart",
    file: "packages/core/src/agents/createFits.ts",
    before: "isChanged ? others : part",
    after: "others",
  },
  {
    name: "where nobody can ask, a name that may be one of a record is one",
    file: CUT,
    before: "createFits({ root }).surely",
    after: "createFits({ root }).perhaps",
  },
  {
    name: "nobody asks Valibot about what else is in an object of Valibot",
    file: "packages/core/src/agents/known/knowValibot.ts",
    before: "additionalProperties: ({ value, rest }) => value ?? rest,",
    after: "additionalProperties: () => undefined,",
  },
  {
    name: "nobody asks Valibot about both sides of Valibot",
    file: "packages/core/src/agents/known/knowValibot.ts",
    before: "allOf: ({ options }) => options,",
    after: "allOf: () => undefined,",
  },
  {
    name: "nobody asks Valibot about the shapes of Valibot",
    file: "packages/core/src/agents/known/knowValibot.ts",
    before: "anyOf: ({ options }) => options,",
    after: "anyOf: () => undefined,",
  },
  {
    name: "nobody asks Valibot about a list of Valibot",
    file: "packages/core/src/agents/known/knowValibot.ts",
    before: "items: ({ item, rest }) => item ?? rest,",
    after: "items: () => undefined,",
  },
  {
    name: "nobody asks Valibot about the variants of Valibot",
    file: "packages/core/src/agents/known/knowValibot.ts",
    before: "oneOf: ({ options }) => options,",
    after: "oneOf: () => undefined,",
  },
  {
    name: "nobody asks Valibot about a tuple of Valibot",
    file: "packages/core/src/agents/known/knowValibot.ts",
    before: "prefixItems: ({ items }) => items,",
    after: "prefixItems: () => undefined,",
  },
  {
    name: "nobody asks Valibot about the fields of Valibot",
    file: "packages/core/src/agents/known/knowValibot.ts",
    before: "properties: ({ entries }) => entries,",
    after: "properties: () => undefined,",
  },
  {
    name: "nobody asks Valibot about the names of a record of Valibot",
    file: "packages/core/src/agents/known/knowValibot.ts",
    before: "propertyNames: ({ key }) => key,",
    after: "propertyNames: () => undefined,",
  },
  {
    name: "nobody asks Valibot about the whole of it",
    file: "packages/core/src/agents/known/knowValibot.ts",
    before: "return know({ ...root, ...noteOutermost() });",
    after: "return know(root);",
  },
  {
    name: "what a function of Valibot does to all of it is nothing",
    file: "packages/core/src/agents/known/knowValibot.ts",
    before: 'actions.every(isLooking) ? findChange(last) : "any"',
    after: "findChange(last)",
  },
  {
    name: "Valibot shows all of a schema in the end",
    file: "packages/core/src/agents/known/knowValibot.ts",
    before: 'change === "none" ? "inside" : change',
    after: "change",
  },
  {
    name: "a record and a strict object of Valibot take what somebody beside them names",
    file: "packages/core/src/agents/known/knowValibot.ts",
    before: "CLOSED.includes(valibotSchema.type)",
    after: "false",
  },
  {
    name: "a schema that Valibot cannot write is said to be written",
    file: "packages/core/src/agents/known/knowValibot.ts",
    before: "[NOTE.untold]: errors !== undefined",
    after: "[NOTE.untold]: false",
  },
  {
    name: "what comes out of a pipe of Valibot goes into it again",
    file: "packages/core/src/agents/known/lookIntoValibot.ts",
    before: 'own: [isLast ? "inside" : "any"],',
    after: 'own: [isLast ? "none" : "any"],',
  },
  {
    name: "what a pipe of Valibot does in the end is nothing",
    file: "packages/core/src/agents/known/lookIntoValibot.ts",
    before: 'own: [isLast ? "inside" : "any"],',
    after: 'own: ["inside"],',
  },
  {
    name: "Valibot shows what it chooses once it has seen the value",
    file: "packages/core/src/agents/known/lookIntoValibot.ts",
    before: "if (getter.length > 0) {",
    after: "if (false) {",
  },
  {
    name: "Valibot puts a value there for one that is missing, and nobody hears of it",
    file: "packages/core/src/agents/known/lookIntoValibot.ts",
    before: 'schema.default === undefined ? [] : ["filled"]',
    after: "[]",
  },
  {
    name: "Valibot puts a value there for one that is wrong, and nobody hears of it",
    file: "packages/core/src/agents/known/lookIntoValibot.ts",
    before: 'own: [...own, "filled"]',
    after: "own",
  },
  {
    name: "nobody looks into what a schema of Valibot has in it",
    file: "packages/core/src/agents/known/lookIntoValibot.ts",
    before: "return listSchemas(value, isValibot);",
    after: "return [];",
  },
  {
    name: "a brand of Valibot changes a value",
    file: "packages/core/src/agents/known/isLooking.ts",
    before: 'const TYPED = ["brand", "flavor", "readonly"];',
    after: 'const TYPED = [""];',
  },
  {
    name: "Valibot trims a text, and nobody hears of it",
    file: "packages/core/src/agents/known/isLooking.ts",
    before: 'kind !== "transformation" || TYPED.includes(type)',
    after: "true",
  },
  {
    name: "ArkType forgets the flags of an expression",
    file: "packages/core/src/agents/known/knowArkType.ts",
    before: "[pattern, flags]",
    after: '[pattern, ""]',
  },
  {
    name: "of two expressions of ArkType the last one counts",
    file: "packages/core/src/agents/known/knowArkType.ts",
    before: "[...readParts(base[NOTE.expressions]), [pattern, flags]]",
    after: "[[pattern, flags]]",
  },
  {
    name: "ArkType has a `narrow`, and nobody hears of it",
    file: "packages/core/src/agents/known/knowArkType.ts",
    before: "    [NOTE.untold]: true,\n",
    after: "",
  },
  {
    name: "of two records of ArkType one gets lost",
    file: "packages/core/src/agents/known/noteRecord.ts",
    before: "    ...readParts(base[NOTE.records]),\n",
    after: "",
  },
  {
    name: "two types of ArkType that are written alike are one",
    file: "packages/core/src/agents/known/knowArkType.ts",
    before:
      '      if (others.length > 0) {\n        return "unclear";\n      }\n',
    after: "",
  },
  {
    name: "ArkType is asked only about what goes in",
    file: "packages/core/src/agents/known/knowArkType.ts",
    before: "[schema, schema.out]",
    after: "[schema]",
  },
  {
    name: "ArkType is asked only about what comes out",
    file: "packages/core/src/agents/known/knowArkType.ts",
    before: "[schema, schema.out]",
    after: "[schema.out]",
  },
  {
    name: "an app that puts something around ArkType is ArkType",
    file: "packages/core/src/agents/known/knowArkType.ts",
    before:
      "  if (!isArkType(schema)) {\n    return { root, library: SILENT };\n  }\n",
    after: "  if (!isArkType(schema)) {\n    return { root };\n  }\n",
  },
  {
    name: "the names of a record of ArkType are read with an `u`",
    file: "packages/core/src/agents/known/knowArkType.ts",
    before: "mapParts(write(inside, { fallback: NOTES }), nameRecords)",
    after: "write(inside, { fallback: NOTES })",
  },
  {
    name: "a value in a schema is changed like a schema",
    file: "packages/core/src/agents/mapParts.ts",
    before: "if (KEYWORDS.values.includes(keyword)) {",
    after: "if (false) {",
  },
  {
    name: "beside somebody nobody believes that a library has refused it",
    file: "packages/core/src/agents/createFits.ts",
    before: "(!isRecord(found.was) || isOnItsOwn(part, beside))",
    after: "(!isRecord(found.was) || beside.length === 0)",
  },
  {
    name: "a neighbour that fills something in is never the reason for a refusal",
    file: "packages/core/src/agents/createFits.ts",
    before: 'findChange(one) === "none") &&',
    after: "true) &&",
  },
  {
    name: "a strict object that its neighbour adds to is another shape",
    file: "packages/core/src/agents/createFits.ts",
    before: "!isStrict(part, root)",
    after: "true",
  },
  {
    name: "a record takes every name",
    file: "packages/core/src/agents/isStrict.ts",
    before: "    propertyNames !== undefined ||\n",
    after: "",
  },
  {
    name: "only JSON Schema says that a name is wrong",
    file: "packages/core/src/agents/isStrict.ts",
    before: "    part[NOTE.closed] === true ||\n",
    after: "",
  },
  {
    name: "behind a reference no name is wrong",
    file: "packages/core/src/agents/isStrict.ts",
    before:
      "    ($ref !== undefined && isStrict(followRef($ref, root), root, seen)) ||\n",
    after: "",
  },
  {
    name: "in a field no name is wrong",
    file: "packages/core/src/agents/isStrict.ts",
    before: "listInside(part).some((one) => isStrict(one, root, seen))",
    after: "false",
  },
];
