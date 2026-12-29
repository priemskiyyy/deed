// @vitest-environment jsdom
import { DeedError } from "@priemskiyyy/deed";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { Activity, StrictMode, useLayoutEffect, useState } from "react";
import type { PropsWithChildren, ReactNode } from "react";
import { DeedProvider } from "src/context/DeedProvider";
import { Button } from "src/hooks/Button.fixture";
import { createCounter } from "src/hooks/createCounter.fixture";
import { createNotes } from "src/hooks/hooks.fixture";
import { useKept } from "src/hooks/internal/useKept";
import { useAction } from "src/hooks/useAction";
import { useDeed } from "src/hooks/useDeed";
import { useOffers } from "src/hooks/useOffers";
import { useOn } from "src/hooks/useOn";
import { useQuestion } from "src/hooks/useQuestion";
import { useSelect } from "src/hooks/useSelect";
import { useUndo } from "src/hooks/useUndo";
import { afterEach, describe, expect, test, vi } from "vitest";

afterEach(cleanup);

type App = ReturnType<typeof createNotes>;

const provide = ({ deed }: Pick<App, "deed">) =>
  function Provider({ children }: PropsWithChildren) {
    return (
      <StrictMode>
        <DeedProvider deed={deed}>{children}</DeedProvider>
      </StrictMode>
    );
  };

describe("useAction", () => {
  test("a button knows its title, whether it can be pressed, and that it runs", async () => {
    const app = createNotes();
    const { archive } = app.deed.do.notes;

    const { result } = renderHook(() => useAction(archive, { note: "1" }), {
      wrapper: provide(app),
    });

    expect(result.current).toMatchObject({
      title: "Archive",
      keys: "E",
      state: "ready",
      isRunning: false,
    });

    let answer: Promise<unknown> = Promise.resolve();

    act(() => {
      answer = result.current.run();
    });

    expect(result.current.isRunning).toBe(true);

    await act(async () => {
      app.finish();
      await answer;
    });

    expect(result.current).toMatchObject({
      state: "unfit",
      why: "It is archived",
      isRunning: false,
    });
  });

  test("a click runs it for a button", async () => {
    const app = createNotes();
    const { archive } = app.deed.do.notes;

    const Archive = () => {
      const { title, run } = useAction(archive, { note: "1" });

      return <Button onPress={run}>{title}</Button>;
    };

    render(<Archive />, { wrapper: provide(app) });
    fireEvent.click(screen.getByText("Archive"));
    app.finish();
    await act(() => Promise.resolve());

    expect(app.did).toEqual(["archive 1 from button"]);
  });

  test("of three rows only the one that changed renders", async () => {
    const app = createNotes();
    const { archive } = app.deed.do.notes;
    const renders: string[] = [];

    const Row = ({ note }: { note: string }) => {
      const { title, state, run } = useAction(archive, { note });

      renders.push(note);

      return (
        <Button isDisabled={state !== "ready"} onPress={run}>
          {title}
        </Button>
      );
    };

    render(
      <DeedProvider deed={app.deed}>
        <Row note="1" />
        <Row note="2" />
        <Row note="3" />
      </DeedProvider>,
    );

    renders.length = 0;
    act(app.tell);
    expect(renders).toEqual([]);

    await act(async () => {
      fireEvent.click(screen.getAllByText("Archive")[1] ?? document.body);
      app.finish();
      await Promise.resolve();
    });

    expect(new Set(renders)).toEqual(new Set(["2"]));

    renders.length = 0;
    app.now.language = "uk";
    act(app.tell);

    expect(renders).toEqual(["1", "2", "3"]);
  });

  test("what is selected fills the rest, also when it is another one now", async () => {
    const first: { note: string | null } = { note: null };
    const app = createNotes();
    const { archive } = app.deed.do.notes;

    const { result, rerender } = renderHook(
      ({ note }: { note: string | null }) => {
        useSelect({ note });

        return useAction(archive);
      },
      { wrapper: provide(app), initialProps: first },
    );

    expect(result.current.state).toBe("incomplete");

    rerender({ note: "2" });
    expect(result.current.state).toBe("ready");

    await act(async () => {
      const answer = result.current.run();

      app.finish();
      await answer;
    });

    expect(app.did).toEqual(["archive 2 from button"]);
  });

  test("a new input is about the new thing", () => {
    const app = createNotes();
    const { archive } = app.deed.do.notes;

    app.archived.add("2");

    const { result, rerender } = renderHook(
      ({ note }: { note: string }) => useAction(archive, { note }),
      { wrapper: provide(app), initialProps: { note: "1" } },
    );

    const { run } = result.current;

    rerender({ note: "1" });
    expect(result.current.run).toBe(run);

    rerender({ note: "2" });
    expect(result.current.state).toBe("unfit");
    expect(result.current.run).not.toBe(run);
  });

  test("a list that is written in a component is the same list", async () => {
    const app = createNotes();
    const { merge } = app.deed.do.notes;
    const seen = new Set<unknown>();

    const { result, rerender } = renderHook(
      ({ notes }) => useAction(merge, { notes: [...notes] }),
      { wrapper: provide(app), initialProps: { notes: ["1", "2"] } },
    );

    seen.add(result.current.run);
    rerender({ notes: ["1", "2"] });
    seen.add(result.current.run);

    expect([result.current.state, seen.size]).toEqual(["ready", 1]);

    rerender({ notes: ["1", "3"] });
    await act(async () => {
      await result.current.run();
    });

    expect(app.did).toEqual(["merge 1 3"]);
  });

  test.each([
    ["a file", new File([], "a")],
    ["nothing", undefined],
    ["a list", []],
  ])("%s is not the same as an object with nothing in it", (_, thing) => {
    const first: { thing: unknown } = { thing };

    const { result, rerender } = renderHook((value) => useKept(value), {
      initialProps: first,
    });

    for (const next of [{ thing: {} }, { thing }]) {
      rerender(next);
      expect(result.current).toBe(next);
    }
  });

  test("a file and a date go through as they are", async () => {
    const app = createNotes();
    const { attach } = app.deed.do.notes;
    const file = new File(["bees"], "bees.txt");
    const day = new Date(0);

    const { result } = renderHook(() => useAction(attach, { file, day }), {
      wrapper: provide(app),
    });

    expect(result.current.state).toBe("ready");
    await act(() => result.current.run());
    expect(app.did).toEqual(["attach bees.txt"]);
  });

  test("a button and a row wait while nobody knows the rights, and then they are ready", async () => {
    const app = createNotes();
    const { remove } = app.deed.do.notes;

    app.now.decision = { status: "unknown" };

    const { result } = renderHook(
      () => {
        const offers = useOffers();

        return {
          button: useAction(remove, { note: "1" }),
          row: offers.find(({ id }) => id === remove.id),
        };
      },
      { wrapper: provide(app) },
    );

    app.deed.select({ note: "1" });

    const unclear = { state: "unclear", why: "One moment" };

    expect(result.current).toMatchObject({ button: unclear, row: unclear });
    expect(await result.current.button.run()).toEqual({
      status: "unclear",
      why: "One moment",
    });
    expect(app.did).toEqual([]);

    act(() => {
      app.now.decision = { status: "yes" };
      app.tell();
    });

    const ready = { state: "ready", why: null };

    expect(result.current).toMatchObject({ button: ready, row: ready });
    expect(app.did).toEqual([]);
  });

  test("a handle of a module is about the person of the tree", async () => {
    const app = createNotes();
    const { remove } = app.deed.do.notes;
    const bob = app.deed.for({ id: "bob", isOwner: false });

    const { result } = renderHook(() => useAction(remove, { note: "1" }), {
      wrapper: provide({ deed: bob }),
    });

    expect(result.current).toMatchObject({
      state: "denied",
      why: "Only the owner",
    });
    expect(await result.current.run()).toMatchObject({ status: "denied" });
    expect(remove.look({ note: "1" }).state).toBe("ready");
  });
});

describe("useOn", () => {
  test("a component does it while it is there, with what it knows now", async () => {
    const app = createNotes();
    const { find } = app.deed.do.notes;
    const said: string[] = [];

    const { rerender, unmount } = renderHook(
      ({ word }: { word: string }) => {
        useOn(find, {
          run: () => {
            said.push(word);
          },
        });
      },
      { wrapper: provide(app), initialProps: { word: "one" } },
    );

    await find();
    rerender({ word: "two" });
    await find();
    expect(said).toEqual(["one", "two"]);

    unmount();
    expect(await find()).toEqual({ status: "absent" });
  });

  test("whoever came last does it, also after the first one rendered again", async () => {
    const app = createNotes();
    const { find } = app.deed.do.notes;
    const said: string[] = [];

    const Field = ({ name }: { name: string }) => {
      const [word, setWord] = useState("one");

      useOn(find, {
        run: () => {
          said.push(`${name} ${word}`);
        },
      });

      return (
        <button
          onClick={() => {
            setWord("two");
          }}
        >
          {name}
        </button>
      );
    };

    render(
      <>
        <Field name="first" />
        <Field name="last" />
      </>,
      { wrapper: provide(app) },
    );

    fireEvent.click(screen.getByText("first"));
    await find();
    fireEvent.click(screen.getByText("last"));
    await find();

    expect(said).toEqual(["last one", "last two"]);
  });

  test("of a page and what is in it, the inner one does it", async () => {
    const app = createNotes();
    const { find } = app.deed.do.notes;
    const said: string[] = [];

    const Part = ({
      name,
      children,
    }: {
      name: string;
      children?: ReactNode;
    }) => {
      useOn(find, {
        run: () => {
          said.push(name);
        },
      });

      return children;
    };

    const App = ({ isOpen }: { isOpen: boolean }) => (
      <Part name="page">{isOpen ? <Part name="dialog" /> : null}</Part>
    );

    const { rerender } = render(<App isOpen />, { wrapper: provide(app) });

    await find();
    rerender(<App isOpen={false} />);
    await find();

    expect(said).toEqual(["dialog", "page"]);
  });

  test("choices are rows of the menu, also while that renders, and new ones come by themselves", async () => {
    const app = createNotes();
    const { open } = app.deed.do.notes;
    const opened: string[] = [];

    const Page = () => {
      const [notes, setNotes] = useState(["1"]);

      useOn(open, {
        run: ({ note }) => {
          opened.push(note);
        },
        choices: () =>
          notes.map((note) => ({ id: note, title: note, input: { note } })),
      });

      return (
        <button
          onClick={() => {
            setNotes(["1", "2"]);
          }}
        >
          More
        </button>
      );
    };

    const Menu = () => {
      const offers = useOffers();

      return (
        <ul>
          {offers.flatMap(({ id, action, title, run }) => {
            if (action !== "notes.open") {
              return [];
            }

            return [
              <li key={id}>
                <Button onPress={run}>{title}</Button>
              </li>,
            ];
          })}
        </ul>
      );
    };

    render(
      <>
        <Page />
        <Menu />
      </>,
      { wrapper: provide(app) },
    );

    const list = () =>
      screen.getAllByRole("listitem").map(({ textContent }) => textContent);

    expect(list()).toEqual(["1"]);
    fireEvent.click(screen.getByText("More"));
    expect(list()).toEqual(["1", "2"]);

    await act(async () => {
      fireEvent.click(screen.getByText("2"));
      await Promise.resolve();
    });
    expect(opened).toEqual(["2"]);
    expect(app.errors).toEqual([]);
  });

  test("whoever stops to offer choices leaves one row", () => {
    const app = createNotes();
    const { open } = app.deed.do.notes;
    const between: string[][] = [];

    const list = () =>
      app.deed.offers().flatMap(({ id, action }) => {
        if (action !== "notes.open") {
          return [];
        }

        return [id];
      });

    const { rerender } = renderHook(
      ({ isKnown }: { isKnown: boolean }) => {
        // Somebody asks before React has told that they are gone.
        useLayoutEffect(() => {
          between.push(list());
        }, [isKnown]);

        useOn(open, {
          run: () => {},
          ...(isKnown && {
            choices: () => [{ id: "1", title: "Bees", input: { note: "1" } }],
          }),
        });
      },
      { wrapper: provide(app), initialProps: { isKnown: true } },
    );

    expect(list()).toEqual(["notes.open:1"]);
    rerender({ isKnown: false });
    expect(between.at(-1)).toEqual([]);
    expect(list()).toEqual(["notes.open"]);
  });
});

describe("useQuestion and useUndo", () => {
  test("what is final is asked, and the answer counts", async () => {
    const app = createNotes();
    const { remove } = app.deed.do.notes;

    const { result, unmount } = renderHook(() => useQuestion(), {
      wrapper: provide(app),
    });

    let answer: Promise<unknown> = Promise.resolve();

    act(() => {
      answer = remove({ note: "1" });
    });

    expect(result.current).toMatchObject({
      action: "notes.remove",
      title: "Delete",
      input: { note: "1" },
      from: "code",
    });

    await act(async () => {
      result.current?.answer(true);
      await answer;
    });

    expect(result.current).toBe(null);
    expect(app.did).toEqual(["delete 1"]);

    unmount();
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });

    expect(await remove({ note: "2" })).toEqual({ status: "refused" });
  });

  test("the last thing can be taken back, once", async () => {
    const app = createNotes();
    const { archive } = app.deed.do.notes;
    const { result } = renderHook(() => useUndo(), { wrapper: provide(app) });

    expect(result.current).toBe(null);

    await act(async () => {
      const answer = archive({ note: "1" });

      app.finish();
      await answer;
    });

    expect(result.current?.title).toBe("Archive");

    await act(async () => {
      await result.current?.undo();
    });

    expect(result.current).toBe(null);
    expect(app.did).toEqual(["archive 1 from code", "back 1"]);
  });
});

describe("useSelect", () => {
  test("it is selected while the component is there, and only told once", () => {
    const app = createNotes();
    const listener = vi.fn();

    const { rerender, unmount } = renderHook(
      ({ note }: { note: string }) => {
        useSelect({ note });
      },
      { wrapper: provide(app), initialProps: { note: "1" } },
    );

    app.deed.subscribe(listener);
    rerender({ note: "1" });
    expect(listener).not.toHaveBeenCalled();
    expect(app.deed.selected()).toEqual({ note: "1" });

    rerender({ note: "2" });
    expect(app.deed.selected()).toEqual({ note: "2" });
    expect(listener).toHaveBeenCalledTimes(1);

    unmount();
    expect(app.deed.selected()).toEqual({});
    expect(listener).toHaveBeenCalledTimes(2);
  });

  /** Selects a note, and has something else in it. */
  const Part = ({
    note,
    notes,
    children,
  }: {
    note: string | null | undefined;
    notes?: string[];
    children?: ReactNode;
  }) => {
    useSelect({ note, notes });

    return children;
  };

  test("whoever is left is still heard, and once nobody is left nobody listens to the app", () => {
    const { deed, countListeners } = createNotes();
    const listener = vi.fn();

    const App = ({ notes }: { notes: (string | undefined)[] }) => (
      <DeedProvider deed={deed}>
        {notes.map((note, index) => (
          <Part key={index} note={note} />
        ))}
      </DeedProvider>
    );

    const { rerender } = render(<App notes={["1", "2"]} />);
    const stopListening = deed.subscribe(listener);

    rerender(<App notes={["1", undefined]} />);
    expect(deed.selected()).toEqual({ note: "1" });
    expect(listener).toHaveBeenCalledTimes(1);

    rerender(<App notes={["1"]} />);
    rerender(<App notes={["3"]} />);
    expect(deed.selected()).toEqual({ note: "3" });
    expect(listener).toHaveBeenCalledTimes(2);

    rerender(<App notes={[]} />);
    rerender(<App notes={["4"]} />);
    expect(listener).toHaveBeenCalledTimes(4);

    stopListening();
    rerender(<App notes={[]} />);
    expect(deed.selected()).toEqual({});
    expect(countListeners()).toBe(0);
  });

  test("a dialog that was there before it opened wins when it opens", () => {
    const app = createNotes();

    // The effects of a page come after those of what is in it.
    const Page = ({ dialog }: { dialog: string | null }) => (
      <Part note="1">
        <Part note={dialog} notes={["7"]} />
      </Part>
    );

    const { rerender } = render(<Page dialog={null} />, {
      wrapper: provide(app),
    });

    expect(app.deed.selected()).toEqual({ note: "1", notes: ["7"] });

    rerender(<Page dialog="5" />);
    expect(app.deed.selected()).toEqual({ note: "5", notes: ["7"] });

    rerender(<Page dialog={null} />);
    expect(app.deed.selected()).toEqual({ note: "1", notes: ["7"] });
  });

  test("a page that has read its note does not take it from the dialog that is open above it", () => {
    const app = createNotes();

    const App = ({ page }: { page: string | null }) => (
      <StrictMode>
        <DeedProvider deed={app.deed}>
          <Part note={page} />
          <Part note="5" />
        </DeedProvider>
      </StrictMode>
    );

    const { rerender } = render(<App page={null} />);

    expect(app.deed.selected()).toEqual({ note: "5" });

    rerender(<App page="1" />);
    expect(app.deed.selected()).toEqual({ note: "5" });
  });

  test("a dialog that is always there wins over a page that came later", async () => {
    const app = createNotes();
    const { find } = app.deed.do.notes;

    const Search = ({ word }: { word: string | null }) => {
      useOn(find, {
        ...(word !== null && {
          run: () => {
            app.did.push(word);
          },
        }),
      });

      return null;
    };

    const App = ({ page, dialog }: { page: string; dialog: string | null }) => (
      <>
        <Part key={page} note={page}>
          <Search word={page} />
        </Part>
        <Part note={dialog}>
          <Search word={dialog} />
        </Part>
      </>
    );

    const { rerender } = render(<App page="1" dialog={null} />, {
      wrapper: provide(app),
    });

    rerender(<App page="2" dialog={null} />);
    rerender(<App page="2" dialog="5" />);
    await find();

    expect(app.deed.selected()).toEqual({ note: "5" });
    expect(app.did).toEqual(["5"]);

    rerender(<App page="3" dialog="5" />);
    await find();

    expect(app.deed.selected()).toEqual({ note: "5" });
    expect(app.did).toEqual(["5", "5"]);
  });

  test("two roots with one Deed do not ask each other for ever", () => {
    const app = createNotes();
    const drawn = createCounter();

    const Counted = ({ note }: { note: string }) => {
      drawn.count();
      useSelect({ note });

      return null;
    };

    const draw = (note: string) =>
      render(<Counted note={note} />, { wrapper: provide(app) });

    const first = draw("1");
    const second = draw("2");

    // Nobody stands further down here, so it is one of them.
    expect(["1", "2"]).toContain(app.deed.selected().note);
    expect(drawn.times).toBeLessThan(20);

    second.unmount();
    expect(app.deed.selected()).toEqual({ note: "1" });

    first.unmount();
    expect(app.deed.selected()).toEqual({});
  });

  test("who does it is right also when somebody before it asks for new places", async () => {
    const app = createNotes();
    const { find } = app.deed.do.notes;

    const Search = ({ word }: { word: string }) => {
      useOn(find, {
        run: () => {
          app.did.push(word);
        },
      });

      return null;
    };

    // They come together, and only the one in the middle is about the same as the page.
    const App = ({ isOpen }: { isOpen: boolean }) => (
      <>
        <Part note="1" />
        {isOpen ? (
          <>
            <Search word="first" />
            <Part note="5" />
            <Search word="last" />
          </>
        ) : null}
      </>
    );

    const { rerender } = render(<App isOpen={false} />, {
      wrapper: provide(app),
    });

    rerender(<App isOpen />);
    await find();
    expect(app.did).toEqual(["last"]);
  });

  test("something new on every render does not render for ever", () => {
    const app = createNotes();
    const drawn = createCounter();

    // Nobody can tell whether two of these say the same.
    const List = () => {
      drawn.count();
      useSelect({ notes: Object.assign([], { [Symbol.iterator]: () => [] }) });
      useSelect({ note: String(Math.random()) });

      return null;
    };

    const App = ({ isOpen }: { isOpen: boolean }) => (
      <>
        <List />
        {isOpen ? <Part note="5" notes={["7"]} /> : null}
      </>
    );

    const { rerender } = render(<App isOpen={false} />, {
      wrapper: provide(app),
    });

    rerender(<App isOpen />);
    expect(app.deed.selected()).toEqual({ note: "5", notes: ["7"] });
  });

  test("a component that is another one on every render does not render for ever", () => {
    const app = createNotes();
    const drawn = createCounter();

    const Page = ({ note }: { note: string }) => {
      const Inner = () => {
        useSelect({ note: "5" });

        return null;
      };

      drawn.count();
      useSelect({ note });

      return <Inner />;
    };

    const { rerender } = render(<Page note="1" />, { wrapper: provide(app) });

    rerender(<Page note="2" />);
    expect(app.deed.selected()).toEqual({ note: "5" });
  });

  test("a dialog that opens wins over what code selected before", async () => {
    const app = createNotes();
    const { find } = app.deed.do.notes;

    const Search = ({ word }: { word: string }) => {
      useOn(find, {
        run: () => {
          app.did.push(word);
        },
      });

      return null;
    };

    const App = ({ isOpen }: { isOpen: boolean }) => (
      <Part note="1">
        <Search word="page" />
        {isOpen ? (
          <Part note="5">
            <Search word="dialog" />
          </Part>
        ) : null}
      </Part>
    );

    const { rerender } = render(<App isOpen={false} />, {
      wrapper: provide(app),
    });

    const stop = app.deed.select({ note: "3" });

    find.on({
      run: () => {
        app.did.push("code");
      },
    });
    await find();
    expect(app.deed.selected()).toEqual({ note: "3" });

    rerender(<App isOpen />);
    await find();
    expect(app.deed.selected()).toEqual({ note: "5" });
    expect(app.did).toEqual(["code", "dialog"]);

    stop();
    expect(app.deed.selected()).toEqual({ note: "5" });
  });

  test("rows that select nothing do not make each other render, and nobody hears of them", () => {
    const app = createNotes();
    const drawn = vi.fn();
    const listener = vi.fn();

    const Row = ({ note }: { note: string | null }) => {
      drawn();
      useSelect({ note });

      return null;
    };

    const List = ({ size, note }: { size: number; note: string | null }) =>
      Array.from({ length: size }, (_, index) => (
        <Row key={index} note={index === 1 ? note : null} />
      ));

    const { rerender } = render(<List size={3} note={null} />, {
      // Strict mode would render each of them twice.
      wrapper: ({ children }) => (
        <DeedProvider deed={app.deed}>{children}</DeedProvider>
      ),
    });

    app.deed.subscribe(listener);
    drawn.mockClear();
    rerender(<List size={5} note={null} />);

    expect(drawn).toHaveBeenCalledTimes(5);
    expect(listener).not.toHaveBeenCalled();

    rerender(<List size={5} note="1" />);

    expect(drawn).toHaveBeenCalledTimes(10);
    expect(listener).toHaveBeenCalledTimes(1);

    // Also not of those that come while another one is selected.
    rerender(<List size={7} note="1" />);

    expect(drawn).toHaveBeenCalledTimes(17);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  test("in an Activity, what is hidden and comes back is where it was, and what has left does not come along", async () => {
    const app = createNotes();

    const App = ({
      mode,
      isOpen = true,
    }: {
      mode: "hidden" | "visible";
      isOpen?: boolean;
    }) => (
      <>
        <Activity mode={mode}>
          <Part note="1" />
        </Activity>
        {isOpen ? <Part note="5" /> : null}
      </>
    );

    const { rerender } = render(<App mode="visible" />, {
      wrapper: provide(app),
    });

    await act(async () => {
      rerender(<App mode="hidden" />);
    });
    await act(async () => {
      rerender(<App mode="visible" />);
    });

    expect(app.deed.selected()).toEqual({ note: "5" });

    await act(async () => {
      rerender(<App mode="hidden" />);
    });
    await act(async () => {
      rerender(<App mode="hidden" isOpen={false} />);
    });
    await act(async () => {
      rerender(<App mode="visible" isOpen={false} />);
    });

    expect(app.deed.selected()).toEqual({ note: "1" });
  });

  test("in an Activity, whoever was hidden while all others were asked is still where it was", async () => {
    const app = createNotes();

    const App = ({
      mode = "visible",
      first = null,
      last = null,
    }: {
      mode?: "hidden" | "visible";
      first?: string | null;
      last?: string | null;
    }) => (
      <>
        <Activity mode={mode}>
          <Part note={first} />
        </Activity>
        <Part note="5" />
        {last === null ? null : <Part note={last} />}
      </>
    );

    const { rerender } = render(<App />, { wrapper: provide(app) });

    // The last one makes the one in the middle take a new place.
    for (const step of [
      <App key="app" mode="hidden" />,
      <App key="app" mode="hidden" last="6" />,
      <App key="app" mode="hidden" />,
      <App key="app" />,
      <App key="app" first="1" />,
    ]) {
      await act(async () => {
        rerender(step);
      });
    }

    expect(app.deed.selected()).toEqual({ note: "5" });
  });
});

describe("a tree that is not right", () => {
  const readError = (hook: () => unknown, app?: Pick<App, "deed">) => {
    // React writes down what a component throws.
    vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      renderHook(hook, app === undefined ? {} : { wrapper: provide(app) });
    } catch (error) {
      return error;
    }

    return null;
  };

  test("nothing, and then something else", () => {
    const app = createNotes();

    const nothing: Parameters<typeof useSelect>[0] = { note: undefined };

    const { rerender } = renderHook(useSelect, {
      wrapper: provide(app),
      initialProps: nothing,
    });

    expect(app.deed.selected()).toEqual({});

    rerender({ notes: ["1"] });

    expect(app.deed.selected()).toEqual({ notes: ["1"] });
  });

  test("a list that selects something else does not take it from the dialog above it", () => {
    const app = createNotes();

    const List = ({ note }: { note: string }) => {
      useSelect({ note });

      return null;
    };

    const { rerender, unmount } = render(<List note="1" />, {
      wrapper: provide(app),
    });

    rerender(
      <>
        <List note="1" />
        <List key="dialog" note="5" />
      </>,
    );

    expect(app.deed.selected()).toEqual({ note: "5" });

    rerender(
      <>
        <List note="2" />
        <List key="dialog" note="5" />
      </>,
    );

    expect(app.deed.selected()).toEqual({ note: "5" });

    rerender(<List note="2" />);

    expect(app.deed.selected()).toEqual({ note: "2" });

    unmount();

    expect(app.deed.selected()).toEqual({});
  });

  test("without a provider it is said who looked for it", () => {
    const error = readError(useDeed);

    expect(error).toBeInstanceOf(DeedError);
    expect(error).toMatchObject({
      code: "NO_PROVIDER",
      message: "Deed: useDeed() was called outside a <DeedProvider>.",
    });
  });

  test.each(["notes.nothing", "nothing.archive"])(
    "%s is not in the list of the tree",
    (id) => {
      const app = createNotes();
      const { archive } = app.deed.do.notes;

      const { look, press, on } = archive;

      const other = Object.assign(() => archive({ note: "1" }), {
        look,
        press,
        on,
        id,
      });

      expect(readError(() => useAction(other), app)).toMatchObject({
        code: "WRONG_LIST",
        message: `Deed: "${id}" is not in the list of the Deed of this <DeedProvider>.`,
      });
    },
  );
});

test("useDeed gives the one of the tree", () => {
  const app = createNotes();
  const { result } = renderHook(useDeed, { wrapper: provide(app) });

  expect(result.current).toBe(app.deed);
});
