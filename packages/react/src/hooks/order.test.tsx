// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import {
  Activity,
  Suspense,
  use,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from "react";
import type { ActivityProps, ReactNode } from "react";
import { DeedProvider } from "src/context/DeedProvider";
import { createCounter } from "src/hooks/createCounter.fixture";
import { createNotes } from "src/hooks/hooks.fixture";
import { useDeed } from "src/hooks/useDeed";
import { useOn } from "src/hooks/useOn";
import { useSelect } from "src/hooks/useSelect";
import { afterEach, describe, expect, test, vi } from "vitest";

afterEach(cleanup);

type App = ReturnType<typeof createNotes>;

/** Without the strict mode, which would render everything twice. */
const provide = ({ deed }: Pick<App, "deed">) =>
  function Provider({ children }: { children: ReactNode }) {
    return <DeedProvider deed={deed}>{children}</DeedProvider>;
  };

/** Selects a note, some notes, or both. */
const Part = ({
  note = null,
  notes = null,
}: {
  note?: string | null;
  notes?: string[] | null;
}) => {
  useSelect({ note, notes });

  return null;
};

describe("nobody is asked for ever where they stand", () => {
  test("a page that makes a promise whenever it renders", async () => {
    const app = createNotes();
    const loaded = createCounter();

    const load = () => {
      loaded.count();

      return Promise.resolve("5");
    };

    const Details = ({ note }: { note: Promise<string> }) => {
      useSelect({ note: use(note) });

      return null;
    };

    const Page = () => {
      useSelect({ note: "1" });

      return (
        <Suspense>
          <Details note={load()} />
        </Suspense>
      );
    };

    await act(async () => {
      render(<Page />, { wrapper: provide(app) });
    });

    expect(app.deed.selected()).toEqual({ note: "5" });
    expect(loaded.times).toBeLessThan(10);
  });

  test("another root, and a component that is another one on every render", () => {
    const app = createNotes();
    const drawn = createCounter();

    const Page = () => {
      const Inner = () => {
        useSelect({ note: "5" });

        return null;
      };

      drawn.count();
      useSelect({ notes: ["1"] });

      return <Inner />;
    };

    render(<Part note="2" />, { wrapper: provide(app) });
    render(<Page />, { wrapper: provide(app) });

    expect(app.deed.selected().notes).toEqual(["1"]);
    expect(["2", "5"]).toContain(app.deed.selected().note);
  });

  test("two roots, each with a component that is another one on every render", () => {
    const app = createNotes();
    const drawn = createCounter();
    const keys = createCounter();

    const Page = ({ note }: { note: string }) => {
      drawn.count();
      keys.count();
      useSelect({ notes: ["1"] });

      return <Part key={keys.times} note={note} />;
    };

    render(<Page note="1" />, { wrapper: provide(app) });
    render(<Page note="2" />, { wrapper: provide(app) });

    expect(drawn.times).toBeLessThan(10);
  });

  test.each([
    ["a page", ["1"], 10],
    // Whoever is asked while the other one speaks has still to answer.
    ["two pages", ["1", "2"], 20],
  ])(
    "%s with a new promise and a new component on every render",
    async (_, pages, most) => {
      const app = createNotes();
      const loaded = createCounter();

      const Details = ({ note }: { note: Promise<string> }) => {
        useSelect({ note: use(note) });

        return null;
      };

      const Page = ({ note }: { note: string }) => {
        loaded.count();

        // So that a mistake here is a red test, and not one without an end.
        if (loaded.times > 100) {
          throw new Error("It loads for ever.");
        }

        useSelect({ note });

        return (
          <Suspense>
            <Details
              key={loaded.times}
              note={Promise.resolve(`${note} more`)}
            />
          </Suspense>
        );
      };

      await act(async () => {
        render(
          pages.map((note) => <Page key={note} note={note} />),
          { wrapper: provide(app) },
        );
      });

      expect(app.deed.selected()).toEqual({ note: `${pages.at(-1)} more` });
      expect(loaded.times).toBeLessThan(most);
    },
  );

  test.each([
    [
      "with a hook that nobody disputes",
      () => {
        const deed = useDeed();
        const { find } = deed.do.notes;

        useOn(find, { run: () => {} });
      },
      null,
    ],
    ["and something else in its place meanwhile", () => {}, "loading"],
  ])(
    "a new promise and a new component on every render, %s",
    async (_, useMore, meanwhile) => {
      const app = createNotes();
      const loaded = createCounter();

      const Details = ({ note }: { note: Promise<string> }) => {
        useMore();
        useSelect({ note: use(note) });

        return null;
      };

      const Page = () => {
        loaded.count();
        useSelect({ note: "1" });

        return (
          <Suspense
            fallback={meanwhile === null ? null : <Part notes={[meanwhile]} />}
          >
            <Details key={loaded.times} note={Promise.resolve("1 more")} />
          </Suspense>
        );
      };

      await act(async () => {
        render(<Page />, { wrapper: provide(app) });
      });

      expect(app.deed.selected()).toEqual({ note: "1 more" });
      expect(loaded.times).toBeLessThan(10);
    },
  );

  test("whoever is not asked any more does not load again when somebody else selects something", async () => {
    const app = createNotes();
    const loaded = createCounter();

    const Details = () => {
      loaded.count();
      useSelect({ note: use(Promise.resolve("details")) });

      return null;
    };

    const headers = createSwitch("1", (note) => <Part note={note} />);

    await act(async () => {
      render(
        <>
          <headers.Switch />
          <Suspense>
            <Details />
          </Suspense>
        </>,
        { wrapper: provide(app) },
      );
    });

    const { times } = loaded;

    for (const note of ["2", "3", "4"]) {
      await act(async () => {
        headers.turn(note);
      });
    }

    expect(loaded.times).toBe(times);
  });

  test("another root that is about the same as the rows of this one", () => {
    const app = createNotes();
    const drawn = createCounter();

    const Row = ({ note }: { note: string | null }) => {
      drawn.count();
      useSelect({ note });

      return null;
    };

    const List = ({ active }: { active: number }) =>
      Array.from({ length: 5 }, (_, index) => (
        <Row key={index} note={index === active ? `${index}` : null} />
      ));

    render(<Row note="here" />, { wrapper: provide(app) });

    const { rerender } = render(<List active={0} />, { wrapper: provide(app) });

    drawn.times = 0;

    for (const active of [1, 2, 3, 4]) {
      rerender(<List active={active} />);
    }

    expect(drawn.times).toBe(20);
  });
});

/** What somebody waits for, until it is opened. */
const createGate = () => {
  let open = (_: string) => {};

  const promise = new Promise<string>((resolve) => {
    open = resolve;
  });

  return { promise, open };
};

/** Loads each note once, as a library would do it. */
const createCache = () => {
  const cache = new Map<string, Promise<string>>();

  return (id: string) => {
    const loading = cache.get(id) ?? Promise.resolve(`note ${id}`);

    cache.set(id, loading);

    return loading;
  };
};

/** Something that comes and goes by itself, so that nobody around it renders. */
const createSwitch = <State,>(
  first: State,
  draw: (now: State) => ReactNode,
) => {
  let turn = (_: State) => {};

  const Switch = () => {
    const [now, setNow] = useState(first);

    turn = setNow;

    return draw(now);
  };

  return {
    Switch,
    turn: (next: State) => {
      turn(next);
    },
  };
};

test("a page that did nothing wrong is asked, whoever went away before it", async () => {
  const app = createNotes();
  const [never, second] = [createGate(), createGate()];
  const now = { isStuck: false };

  const Details = ({ note }: { note: Promise<string> }) => {
    useSelect({ note: use(note) });

    return null;
  };

  // It makes a promise whenever it renders, and at last it waits for ever.
  const First = () => {
    useSelect({ notes: ["1"] });

    return (
      <Suspense>
        <Details
          note={now.isStuck ? never.promise : Promise.resolve("first")}
        />
      </Suspense>
    );
  };

  const pages = createSwitch("first", (page) => {
    if (page === "first") {
      return <First />;
    }

    return (
      <Suspense>
        <Details note={second.promise} />
      </Suspense>
    );
  });

  const createDialog = (note: string) =>
    createSwitch(false, (isOpen) => {
      if (!isOpen) {
        return null;
      }

      return <Part note={note} />;
    });

  const [panel, question] = [createDialog("panel"), createDialog("question")];

  await act(async () => {
    render(
      <>
        <pages.Switch />
        <panel.Switch />
        <question.Switch />
      </>,
      { wrapper: provide(app) },
    );
  });
  await act(async () => {
    panel.turn(true);
  });

  now.isStuck = true;

  await act(async () => {
    question.turn(true);
  });
  await act(async () => {
    question.turn(false);
    pages.turn("second");
  });

  expect(app.deed.selected()).toEqual({ note: "panel" });

  await act(async () => {
    second.open("second");
  });

  expect(app.deed.selected()).toEqual({ note: "panel" });
});

describe("a dialog further down wins over whoever waits for its data", () => {
  const FIRST = ["1", "2", "3"];

  test("a preview of what is selected, which changes when the dialog comes", async () => {
    const app = createNotes();
    const load = createCache();

    const Preview = () => {
      const id = useSyncExternalStore(
        app.deed.subscribe,
        () => app.deed.selected().notes?.[0] ?? "none",
      );

      useSelect({ note: use(load(id)) });

      return null;
    };

    const App = ({ isOpen = false }: { isOpen?: boolean }) => (
      <>
        <Suspense>
          <Preview />
        </Suspense>
        {isOpen ? <Part note="dialog" notes={["b"]} /> : null}
      </>
    );

    const { rerender } = await act(async () =>
      render(<App />, { wrapper: provide(app) }),
    );

    expect(app.deed.selected()).toEqual({ note: "note none" });

    await act(async () => {
      rerender(<App isOpen />);
    });

    expect(app.deed.selected()).toEqual({ note: "dialog", notes: ["b"] });
  });

  test("a preview of what is selected, below a header that loads as well", async () => {
    const app = createNotes();
    const load = createCache();
    const never = createGate();
    const heard: unknown[] = [];

    const Header = ({ id }: { id: string }) => {
      useSelect({ note: use(load(`header ${id}`)), notes: [id] });

      return null;
    };

    const Preview = () => {
      const { subscribe, selected } = app.deed;

      const id = useSyncExternalStore(
        subscribe,
        () => selected().notes?.[0] ?? "nothing",
      );

      // The first ones never load, because the next one is opened before that.
      useSelect({ note: use(FIRST.includes(id) ? never.promise : load(id)) });

      return null;
    };

    const pages = createSwitch<string | null>(null, (id) => (
      <>
        <Suspense>{id === null ? null : <Header id={id} />}</Suspense>
        <Suspense>
          <Preview />
        </Suspense>
      </>
    ));

    await act(async () => {
      render(<pages.Switch />, { wrapper: provide(app) });
    });

    for (const id of [...FIRST, "4", "5"]) {
      await act(async () => {
        pages.turn(id);
      });
      heard.push(app.deed.selected().note);
    }

    expect(heard).toEqual([
      "note header 1",
      "note header 2",
      "note header 3",
      "note 4",
      "note 5",
    ]);
  });

  test.each([1, 2])(
    "a preview that comes whenever the next row is opened, and hears of that %i renders later",
    async (copies) => {
      const app = createNotes();
      const gates = new Map(["", ...FIRST].map((id) => [id, createGate()]));

      const Preview = ({ id }: { id: string }) => {
        const { promise } = gates.get(id) ?? createGate();

        useSelect({ note: use(promise) });

        return null;
      };

      const Copy = ({ id, left }: { id: string; left: number }) => {
        const [copy, setCopy] = useState(id);

        useLayoutEffect(() => {
          setCopy(id);
        }, [id]);

        if (left === 0) {
          return (
            <Suspense>
              <Preview id={id} />
            </Suspense>
          );
        }

        return <Copy id={copy} left={left - 1} />;
      };

      const Selected = () => {
        const { subscribe, selected } = app.deed;

        const id = useSyncExternalStore(
          subscribe,
          () => selected().notes?.[0] ?? "",
        );

        return <Copy id={id} left={copies} />;
      };

      const rows = createSwitch<string | null>(null, (id) => (
        <>
          {id === null ? null : <Part note={`row ${id}`} notes={[id]} />}
          <Selected />
        </>
      ));

      gates.get("")?.open("nothing");

      await act(async () => {
        render(<rows.Switch />, { wrapper: provide(app) });
      });

      // The last one has loaded before anybody opens it.
      gates.get("3")?.open("note 3");

      for (const [index, id] of FIRST.entries()) {
        await act(async () => {
          rows.turn(id);
          gates.get(FIRST[index - 1] ?? "")?.open(`note ${index}`);
        });
      }

      expect(app.deed.selected()).toEqual({ note: "note 3", notes: ["3"] });
    },
  );

  test("a page that has changed while it was hidden in an Activity", () => {
    const app = createNotes();

    const Page = ({
      note,
      mode,
    }: {
      note: string;
      mode: ActivityProps["mode"];
    }) => (
      <Activity mode={mode}>
        <DeedProvider deed={app.deed}>
          <Part key={note} note={note} />
          <Part note="dialog" />
        </DeedProvider>
      </Activity>
    );

    const { rerender } = render(<Page note="1" mode="visible" />);

    for (const note of ["2", "3", "4", "5"]) {
      rerender(<Page note={note} mode="hidden" />);
      rerender(<Page note={note} mode="visible" />);

      expect(app.deed.selected()).toEqual({ note: "dialog" });
    }
  });

  test("a page that loads something else in the commit in which the dialog comes", async () => {
    const app = createNotes();
    const load = createCache();

    const Details = ({ id }: { id: string }) => {
      useSelect({ note: use(load(id)) });

      return null;
    };

    const App = ({ isOpen = false }: { isOpen?: boolean }) => {
      const [id, setId] = useState("1");

      useLayoutEffect(() => {
        if (isOpen) {
          setId("2");
        }
      }, [isOpen]);

      return (
        <>
          <Suspense>
            <Details id={id} />
          </Suspense>
          {isOpen ? <Part note="dialog" /> : null}
        </>
      );
    };

    const { rerender } = await act(async () =>
      render(<App />, { wrapper: provide(app) }),
    );

    expect(app.deed.selected()).toEqual({ note: "note 1" });

    await act(async () => {
      rerender(<App isOpen />);
    });

    expect(app.deed.selected()).toEqual({ note: "dialog" });
  });
});

describe("what code said last stays, unless somebody says something new about it", () => {
  test("whoever comes with something else", () => {
    const app = createNotes();

    const App = ({ notes }: { notes: string[] | null }) => (
      <>
        <Part note="1" />
        {notes === null ? null : <Part notes={notes} />}
      </>
    );

    const { rerender } = render(<App notes={null} />, {
      wrapper: provide(app),
    });

    app.deed.select({ note: "code" });
    rerender(<App notes={["7"]} />);
    expect(app.deed.selected()).toEqual({ note: "code", notes: ["7"] });

    rerender(<App notes={["8"]} />);
    expect(app.deed.selected()).toEqual({ note: "code", notes: ["8"] });

    rerender(<App notes={null} />);
    expect(app.deed.selected()).toEqual({ note: "code" });
  });

  test("a dialog that closes", () => {
    const app = createNotes();

    const App = ({
      dialog = null,
      second = null,
    }: {
      dialog?: string | null;
      second?: string | null;
    }) => (
      <>
        <Part note="1" />
        <Part note={dialog} />
        <Part note={second} />
      </>
    );

    const { rerender } = render(<App />, { wrapper: provide(app) });

    app.deed.select({ note: "code" });
    rerender(<App dialog="5" />);
    expect(app.deed.selected()).toEqual({ note: "5" });

    rerender(<App dialog="5" second="6" />);
    expect(app.deed.selected()).toEqual({ note: "6" });

    rerender(<App second="6" />);
    expect(app.deed.selected()).toEqual({ note: "6" });

    rerender(<App dialog="5" />);
    expect(app.deed.selected()).toEqual({ note: "5" });

    rerender(<App />);
    expect(app.deed.selected()).toEqual({ note: "code" });
  });

  test("a component that only offers what to choose from", async () => {
    const app = createNotes();
    const { open } = app.deed.do.notes;

    const Page = () => {
      useOn(open, {
        run: () => {
          app.did.push("page");
        },
      });

      return null;
    };

    const List = () => {
      useOn(open, {
        choices: () => [{ id: "1", title: "One", input: { note: "1" } }],
      });

      return null;
    };

    const { rerender } = render(<Page />, { wrapper: provide(app) });

    open.on({
      run: () => {
        app.did.push("code");
      },
    });
    rerender(
      <>
        <Page />
        <List />
      </>,
    );
    await open({ note: "1" });

    expect(app.did).toEqual(["code"]);
    expect(app.deed.offers().map(({ title }) => title)).toContain("One");
  });
});

describe("what a Deed hears", () => {
  test("rows that each tell a store that they are there cost no more than each looking at all", () => {
    /** How often somebody asks what a row selects. */
    const countReads = (size: number) => {
      const app = createNotes();
      let reads = 0;

      const Row = ({ note }: { note: string }) => {
        const [selection] = useState(() => ({
          get note() {
            reads += 1;

            return note;
          },
        }));

        useSelect(selection);
        useLayoutEffect(() => {
          app.tell();
        }, []);

        return null;
      };

      const { unmount } = render(
        Array.from({ length: size }, (_, index) => (
          <Row key={index} note={`${index}`} />
        )),
        { wrapper: provide(app) },
      );

      expect(app.deed.selected()).toEqual({ note: `${size - 1}` });
      unmount();
      expect(app.deed.selected()).toEqual({});

      return reads;
    };

    expect(countReads(80)).toBeLessThan(countReads(40) * 5);
  });

  test("rows that come together are one selection, and code in between makes it two", () => {
    const app = createNotes();
    const select = vi.spyOn(app.deed, "select");

    const List = ({ size }: { size: number }) =>
      Array.from({ length: size }, (_, index) => (
        <Part key={index} note={`${index}`} />
      ));

    const { rerender } = render(<List size={20} />, { wrapper: provide(app) });

    rerender(<List size={40} />);

    expect(select).toHaveBeenCalledTimes(1);
    expect(app.deed.selected()).toEqual({ note: "39" });

    app.deed.select({ note: "code" });
    rerender(<List size={41} />);
    rerender(<List size={42} />);

    expect(select).toHaveBeenCalledTimes(3);
    expect(app.deed.selected()).toEqual({ note: "41" });
  });

  test("code that answers a component is later than it, and a dialog is later than both", async () => {
    const app = createNotes();
    const { find } = app.deed.do.notes;

    const Search = ({ name }: { name: string }) => {
      useOn(find, {
        run: () => {
          app.did.push(name);
        },
      });

      return null;
    };

    // A store that follows what is selected, as code of the app would do it.
    const stop = app.deed.subscribe(() => {
      if (app.deed.selected().notes === undefined) {
        return;
      }

      stop();
      app.deed.select({ note: "code" });
      find.on({
        run: () => {
          app.did.push("code");
        },
      });
    });

    const App = ({ isOpen = false }: { isOpen?: boolean }) => (
      <>
        <Search name="page" />
        <Part notes={["1"]} />
        {isOpen ? <Part note="5" /> : null}
        {isOpen ? <Search name="dialog" /> : null}
      </>
    );

    const { rerender } = render(<App />, { wrapper: provide(app) });

    await find();
    expect(app.deed.selected().note).toBe("code");

    rerender(<App isOpen />);
    await find();

    expect(app.deed.selected().note).toBe("5");
    expect(app.did).toEqual(["code", "dialog"]);
  });

  test("a store that follows what a component says about something else", () => {
    const app = createNotes();
    const followed = new Set<string>();

    app.deed.subscribe(() => {
      const [first] = app.deed.selected().notes ?? [];

      if (first !== undefined && !followed.has(first)) {
        followed.add(first);
        app.deed.select({ note: first });
      }
    });

    const App = ({
      notes,
      isOpen = false,
    }: {
      notes: string[];
      isOpen?: boolean;
    }) => (
      <>
        <Part notes={notes} />
        {isOpen ? <Part note="5" /> : null}
      </>
    );

    const { rerender } = render(<App notes={["1"]} />, {
      wrapper: provide(app),
    });

    rerender(<App notes={["2"]} />);
    expect(app.deed.selected()).toEqual({ note: "2", notes: ["2"] });

    rerender(<App notes={["2"]} isOpen />);
    expect(app.deed.selected()).toEqual({ note: "5", notes: ["2"] });
  });

  test("code of one Deed that follows another one", () => {
    const [app, other] = [createNotes(), createNotes()];

    const App = ({ isOpen = false }: { isOpen?: boolean }) => (
      <>
        <DeedProvider deed={other.deed}>
          <Part notes={["1"]} />
          {isOpen ? <Part note="5" /> : null}
        </DeedProvider>
        <DeedProvider deed={app.deed}>
          <Part note="1" />
        </DeedProvider>
      </>
    );

    const stop = app.deed.subscribe(() => {
      stop();
      other.deed.select({ note: "code" });
    });

    const { rerender } = render(<App />);

    expect(other.deed.selected().note).toBe("code");

    rerender(<App isOpen />);

    expect(other.deed.selected().note).toBe("5");
  });

  test("a hundred notes one after the other leave nothing behind", () => {
    const app = createNotes();

    const App = ({ note }: { note: string }) => (
      <>
        <Part notes={["folder"]} />
        <Part key={note} note={note} />
      </>
    );

    const { rerender, unmount } = render(<App note="0" />, {
      wrapper: provide(app),
    });

    for (let note = 1; note < 100; note += 1) {
      rerender(<App note={`${note}`} />);
    }

    expect(app.deed.selected()).toEqual({ note: "99", notes: ["folder"] });

    unmount();
    expect(app.deed.selected()).toEqual({});
  });

  test("a store that breaks when somebody follows it leaves nothing behind", () => {
    const { deed } = createNotes();

    vi.spyOn(deed, "subscribe").mockImplementationOnce(() => {
      throw new Error("There is no store yet.");
    });

    expect(() =>
      render(
        <DeedProvider deed={deed}>
          <Part note="1" />
        </DeedProvider>,
      ),
    ).toThrow("There is no store yet.");
    expect(deed.selected()).toEqual({});
  });
});
