// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import fc from "fast-check";
import {
  Fragment,
  StrictMode,
  Suspense,
  use,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { DeedProvider } from "src/context/DeedProvider";
import { createNotes } from "src/hooks/hooks.fixture";
import { useSelect } from "src/hooks/useSelect";
import { expect, test } from "vitest";

const { env } = process;

const LIVES = Number(env["DEED_LIVES"] ?? 200);
const SEED = env["DEED_SEED"] === undefined ? 7 : Number(env["DEED_SEED"]);

const NOBODY = "none";

type Loading = { promise: Promise<string>; open: () => void };

/** Loads each note once and keeps it, as every library for data does. */
const createLibrary = () => {
  const all = new Map<string, Loading>();

  const find = (id: string) => {
    let open = () => {};

    const promise = new Promise<string>((resolve) => {
      open = () => {
        resolve(`note ${id}`);
      };
    });

    const loading = all.get(id) ?? { promise, open };

    all.set(id, loading);

    return loading;
  };

  return {
    load: (id: string) => find(id).promise,
    open: (id: string) => {
      find(id).open();
    },
  };
};

type PageProps = { row: string; isAbove: boolean; delay: number };

const createPage = ({ isPickerLoading }: { isPickerLoading: boolean }) => {
  const { deed } = createNotes();
  const { load, open } = createLibrary();

  const Picker = ({ row }: { row: string }) => {
    useSelect({ note: `picker ${row}`, notes: [row] });

    return null;
  };

  const LoadingPicker = ({ row }: { row: string }) => {
    use(load(`picker ${row}`));

    return <Picker row={row} />;
  };

  /** Loads what is selected, and selects it as well. */
  const Preview = ({ id }: { id: string }) => {
    useSelect({ note: use(load(id)) });

    return null;
  };

  /** Hears of it some renders later, as whoever copies something into a state. */
  const Later = ({ id, delay }: { id: string; delay: number }) => {
    const [copy, setCopy] = useState(id);

    useLayoutEffect(() => {
      setCopy(id);
    }, [id]);

    if (delay === 0) {
      return (
        <Suspense>
          <Preview id={id} />
        </Suspense>
      );
    }

    return <Later id={copy} delay={delay - 1} />;
  };

  const Selected = ({ delay }: { delay: number }) => {
    const id = useSyncExternalStore(
      deed.subscribe,
      () => deed.selected().notes?.[0] ?? NOBODY,
    );

    return <Later id={id} delay={delay} />;
  };

  const Page = ({ row, isAbove, delay }: PageProps) => {
    const Some = isPickerLoading ? LoadingPicker : Picker;

    const picker = (
      <Suspense>{row === NOBODY ? null : <Some row={row} />}</Suspense>
    );

    return (
      <DeedProvider deed={deed}>
        {isAbove ? picker : null}
        <Selected delay={delay} />
        {isAbove ? null : picker}
      </DeedProvider>
    );
  };

  return { deed, open, Page };
};

/** When something has loaded: before anybody needs it, once it is on the screen, in the moment in which the next row is opened, or never. */
const WHEN = fc.constantFrom("before", "after", "next", "never");

/** Which row is open, and when its picker and its preview have loaded. */
const STEPS = fc.array(
  fc.record({
    row: fc.constantFrom(NOBODY, NOBODY, "1", "2", "3", "4", "5", "6"),
    picker: WHEN,
    preview: WHEN,
  }),
  { minLength: 1, maxLength: 16, size: "max" },
);

const PAGE = fc.record({
  isStrict: fc.boolean(),
  isAbove: fc.boolean(),
  isPickerLoading: fc.boolean(),
  delay: fc.nat(2),
});

test(
  "however often a picker is closed before the preview has loaded, the one further down is heard",
  { timeout: 40_000 + LIVES * 40 },
  async () => {
    await fc.assert(
      fc.asyncProperty(
        STEPS,
        PAGE,
        async (steps, { isStrict, isAbove, isPickerLoading, delay }) => {
          const { deed, open, Page } = createPage({ isPickerLoading });
          const loaded = new Set<string>();
          const props = { isAbove, delay };

          const finish = (ids: string[]) => {
            for (const id of ids) {
              loaded.add(id);
              open(id);
            }
          };

          const expectHeard = (row: string) => {
            const isPicked =
              row !== NOBODY &&
              (!isPickerLoading || loaded.has(`picker ${row}`));

            const id = isPicked ? row : NOBODY;
            const isPreview = loaded.has(id) && (isAbove || !isPicked);

            expect(deed.selected()).toEqual({
              note: isPreview ? `note ${id}` : `picker ${id}`,
              ...(isPicked && { notes: [id] }),
            });
          };

          finish([NOBODY]);

          const { rerender } = await act(async () =>
            render(<Page row={NOBODY} {...props} />, {
              wrapper: isStrict ? StrictMode : Fragment,
            }),
          );

          let late: string[] = [];

          try {
            for (const { row, picker, preview } of steps) {
              const list = (when: string) => [
                ...(picker === when ? [`picker ${row}`] : []),
                ...(preview === when ? [row] : []),
              ];

              finish(list("before"));
              await act(async () => {
                rerender(<Page row={row} {...props} />);
                finish(late);
              });
              expectHeard(row);
              await act(async () => {
                finish(list("after"));
              });
              expectHeard(row);
              late = list("next");
            }
          } finally {
            cleanup();
          }
        },
      ),
      { numRuns: LIVES, seed: SEED },
    );
  },
);
