import { action } from "src/action";
import { Deed } from "src/Deed";
import { createNotes, sleep } from "src/Deed.fixture";
import { stress } from "src/testing/stress";
import { shorten } from "src/testing/stress/shorten";
import type { Step } from "src/types/testing/Step";
import { describe, expect, test, vi } from "vitest";
import { z } from "zod";

const createApp = () => createNotes();

describe("notes", () => {
  test("a good app stays true, and everything was tried", async () => {
    const { broken, untouched, lives, moves } = await stress(createApp, {
      inputs: {
        "notes.archive": [{ note: "1" }, { note: "2" }],
        "notes.merge": [{ note: "3" }],
        "notes.remove": [{ note: "3" }],
        "theme.set": [{ theme: "dark" }, { theme: "light" }],
      },
      moves: {
        "bob comes": ({ now }) => {
          now.user = { id: "bob", isOwner: false };
        },
      },
      laws: {
        "there is always a theme": ({ now }) => now.theme !== "",
      },
      lives: 30,
    });

    expect(broken).toBe(null);
    // Nobody does it without a component.
    expect(untouched).toEqual(["notes.find"]);
    expect(lives).toBe(30);
    expect(new Set(Object.keys(moves))).toEqual(
      new Set([
        "answer",
        "ask",
        "bob comes",
        "call",
        "giveUp",
        "leave",
        "press",
        "select",
        "try",
        "undo",
        "unselect",
        "wait",
      ]),
    );
  });

  test("a law that breaks comes with the shortest story", async () => {
    const { broken } = await stress(createApp, {
      inputs: {
        "notes.archive": [{ note: "1" }, { note: "2" }],
        "notes.remove": [{ note: "3" }],
      },
      laws: {
        "nobody archives two": ({ notes }) => {
          const archived = Array.from(notes.values()).filter(
            ({ isArchived }) => isArchived,
          );

          if (archived.length < 2) {
            return true;
          }

          return `${archived.length} are`;
        },
      },
    });

    expect(broken?.law).toBe("It is not true that nobody archives two: 2 are");
    expect(broken?.story.length).toBe(2);
    expect(broken?.story.join()).toContain('notes.archive {"note":"1"}');
  });

  test("what fails is found, unless it may", async () => {
    const offline = {
      inputs: { "notes.archive": [{ note: "1" }] },
      moves: {
        "the network goes": ({ now }: ReturnType<typeof createApp>) => {
          now.isDown = true;
        },
      },
      lives: 20,
    };

    const { broken } = await stress(createApp, offline);

    expect(broken?.law).toMatch(/fails: Error: offline\.$/);
    expect(broken?.story).toEqual([
      "the network goes",
      expect.stringContaining("notes.archive"),
    ]);
    expect(
      (
        await stress(createApp, {
          ...offline,
          mayFail: (error) => String(error).includes("offline"),
        })
      ).broken,
    ).toBe(null);
  });
});

describe("what it finds by itself", () => {
  const stressOne = (
    create: (all: string[]) => Deed["options"]["actions"][string],
    more: { patience?: number } = {},
  ) =>
    stress(
      () => {
        const all = ["a"];

        return {
          deed: new Deed({ actions: { list: create(all) } }),
          state: () => all,
        };
      },
      { lives: 20, ...more },
    );

  test("an undo that works only the first time", async () => {
    const { broken } = await stressOne((all) => ({
      add: action({
        title: () => "Add",
        run: () => {
          all.push("b");
        },
        // The second one takes away too much.
        undo: () => {
          all.length = 1;
        },
      }),
    }));

    expect(broken?.law).toBe(
      'The undo of "list.add" does not bring everything back.',
    );
    expect(broken?.story.length).toBe(2);
  });

  test("a reader that writes, once there is something", async () => {
    const { broken } = await stressOne((all) => ({
      look: action({
        title: () => "Look",
        kind: "read",
        run: () => {
          all.push("seen");
        },
      }),
    }));

    expect(broken).toMatchObject({
      law: '"list.look" says that it only reads, and it changes something.',
      story: ["try list.look {}"],
    });
  });

  test("an answer that does not fit", async () => {
    const { broken } = await stressOne((all) => ({
      look: action({
        title: () => "Look",
        kind: "read",
        output: z.object({ first: z.string().max(3) }),
        run: (): unknown => ({ first: all.join() }),
      }),
      add: action({ title: () => "Add", run: () => all.push("b") }),
    }));

    expect(broken?.law).toContain('The result of "list.look" does not fit');
    expect(broken?.story).toEqual([
      "press list.add",
      "an agent calls list.add {}",
      "say yes to list.add",
      "call list.look {}",
    ]);
  });

  test("something without an end", async () => {
    const { broken } = await stressOne(
      () => ({
        wait: action({ title: () => "Wait", run: () => new Promise(() => {}) }),
      }),
      { patience: 5 },
    );

    expect(broken?.law).toContain("This has no end: ");
  });

  test("two rows with one id", async () => {
    const { broken } = await stressOne(() => ({
      open: action({
        title: () => "Open",
        choices: () => [
          { id: "a", title: "A", input: {} },
          { id: "a", title: "B", input: {} },
        ],
        run: () => {},
      }),
    }));

    expect(broken).toMatchObject({
      law: "Two rows of the menu have the same id.",
      story: [],
    });
  });

  test("the same seed is the same story", async () => {
    const tell = () =>
      stressOne((all) => ({
        add: action({
          title: () => "Add",
          run: async () => {
            await sleep(1);
            all.push("b");
          },
          undo: () => {
            all.length = 1;
          },
        }),
      }));

    expect(await tell()).toEqual(await tell());
  });
});

describe("an app that is not easy", () => {
  const createWith = (actions: Deed["options"]["actions"]) => () => ({
    deed: new Deed({ actions }),
    state: () => 0,
  });

  test("a list without rows, and one without samples", async () => {
    const { broken, untouched } = await stress(
      createWith({
        a: {
          none: { describe: "Has nothing to try", kind: "read" },
        },
      }),
      { inputs: { "a.none": [] }, lives: 10 },
    );

    expect(broken).toBe(null);
    expect(untouched).toEqual(["a.none"]);
  });

  test("a list without actions", async () => {
    await expect(stress(createWith({}))).rejects.toThrow(
      "a list without actions has nothing to stress",
    );
  });

  test("an undo that fails while others press", async () => {
    const { broken } = await stress(
      createWith({
        a: {
          b: {
            title: () => "b",
            run: () => {},
            // Alone it works.
            undo: (_input, _result, { from }) => {
              if (from !== "test") {
                throw new Error("no way back");
              }
            },
          },
        },
      }),
      { lives: 20 },
    );

    expect(broken?.law).toBe('The undo of "a.b" fails: Error: no way back.');
  });

  test("an input that JSON cannot say", async () => {
    const { broken } = await stress(
      () => ({
        deed: new Deed({
          actions: {
            a: {
              b: action({
                title: () => "b",
                input: z.object({ at: z.bigint() }),
                run: () => {
                  throw new Error("offline");
                },
              }),
            },
          },
        }),
        state: () => 0,
      }),
      { inputs: { "a.b": [{ at: 5n }] } },
    );

    expect(broken?.story).toHaveLength(1);
    expect(broken?.law).toBe('"a.b" fails: Error: offline.');
  });

  test("an undo that may fail", async () => {
    const { broken } = await stress(
      createWith({
        a: {
          b: {
            title: () => "b",
            run: () => {},
            undo: () => {
              throw new Error("offline");
            },
          },
        },
      }),
      { lives: 10, mayFail: () => true },
    );

    expect(broken).toBe(null);
  });

  test("a law that only says no, and one that breaks what listens", async () => {
    const app = createWith({ a: { b: { title: () => "b", run: () => {} } } });

    expect(
      (await stress(app, { laws: { "it is so": () => false } })).broken,
    ).toMatchObject({ law: "It is not true that it is so.", story: [] });

    const { broken } = await stress(
      createWith({
        a: {
          b: {
            title: () => "b",
            run: () => {
              throw new Error("offline");
            },
          },
        },
      }),
      {
        mayFail: () => {
          throw new Error("nobody knows");
        },
      },
    );

    expect(broken?.law).toMatch(/throws: Error: nobody knows\.$/);
  });

  test("an app with chance of its own keeps the first story", async () => {
    let apps = 0;

    const { broken } = await stress(
      () => {
        apps += 1;

        // The first one only says what is in the list, and the second one lives.
        const isBad = apps === 2;

        return {
          deed: new Deed({
            actions: {
              a: {
                b: {
                  title: () => "b",
                  run: () => {
                    if (isBad) {
                      throw new Error("bad luck");
                    }
                  },
                },
              },
            },
          }),
          state: () => 0,
        };
      },
      { lives: 1 },
    );

    expect(broken?.law).toBe('"a.b" fails: Error: bad luck.');
    expect(broken?.story.length).toBeGreaterThan(0);
  });

  test("a slow app is not shortened for ever", async () => {
    const steps: Step[] = [
      { kind: "own", move: "one" },
      { kind: "own", move: "two" },
    ];

    let now = 0;

    vi.spyOn(Date, "now").mockImplementation(() => {
      now += 1_500;

      return now;
    });

    const isFailing = vi.fn(() => Promise.resolve(false));

    expect(await shorten(steps, isFailing)).toEqual(steps);
    expect(isFailing).toHaveBeenCalledTimes(1);
  });
});
