// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import fc from "fast-check";
import {
  Fragment,
  StrictMode,
  Suspense,
  use,
  useSyncExternalStore,
} from "react";
import type { ReactNode } from "react";
import { DeedProvider } from "src/context/DeedProvider";
import { createNotes } from "src/hooks/hooks.fixture";
import { useOn } from "src/hooks/useOn";
import { useSelect } from "src/hooks/useSelect";
import { expect, test } from "vitest";

const { env } = process;

const LIVES = Number(env["DEED_LIVES"] ?? 200);
const SEED = env["DEED_SEED"] === undefined ? 7 : Number(env["DEED_SEED"]);

/** How often a section may render at most, when each of its hooks is asked three times. The most that was measured is 41. */
const MOST = 60;

/** What the details say, and so how many hooks they have. */
type Words = "note" | "note twice" | "note and notes" | "note and find";

/** Something with a mistake: whoever renders it makes a new promise, so it loads again whenever it is asked for its place. */
type Details = {
  words: Words;
  /** With a new key it is a new component each time. */
  hasNewKey: boolean;
  /** Whether what is there meanwhile says something too. */
  hasFallback: boolean;
  isInOwnRoot: boolean;
};

const DETAILS: fc.Arbitrary<Details> = fc.record({
  words: fc.constantFrom<Words>(
    "note",
    "note twice",
    "note and notes",
    "note and find",
  ),
  hasNewKey: fc.boolean(),
  hasFallback: fc.boolean(),
  isInOwnRoot: fc.boolean(),
});

type LoadingProps = { loading: Promise<string> };

const createPage = () => {
  const { deed } = createNotes();
  const waiting = new Set<() => void>();
  const drawn = { times: 0 };

  const load = (id: string) =>
    new Promise<string>((resolve) => {
      waiting.add(() => {
        resolve(id);
      });
    });

  const Note = ({ loading }: LoadingProps) => {
    const id = use(loading);

    useSelect({ note: id });

    return null;
  };

  const NoteTwice = ({ loading }: LoadingProps) => {
    const id = use(loading);

    useSelect({ note: id });
    useSelect({ note: id });

    return null;
  };

  const NoteAndNotes = ({ loading }: LoadingProps) => {
    const id = use(loading);

    useSelect({ note: id });
    useSelect({ notes: [id] });

    return null;
  };

  const NoteAndFind = ({ loading }: LoadingProps) => {
    const id = use(loading);

    useSelect({ note: id });
    useOn(deed.do.notes.find, { run: () => {} });

    return null;
  };

  const PARTS = {
    note: Note,
    "note twice": NoteTwice,
    "note and notes": NoteAndNotes,
    "note and find": NoteAndFind,
  };

  /** Comes and goes with what is selected. */
  const Hint = () => {
    const note = useSyncExternalStore(
      deed.subscribe,
      () => deed.selected().note,
    );

    if (note !== "header") {
      return null;
    }

    return <Notes />;
  };

  const Notes = () => {
    useSelect({ notes: ["header"] });

    return null;
  };

  const Section = ({ details, id }: { details: Details; id: string }) => {
    const { [details.words]: Part } = PARTS;

    drawn.times += 1;
    useSelect({ note: "header" });

    return (
      <Suspense fallback={details.hasFallback ? <Notes /> : null}>
        <Part key={details.hasNewKey ? drawn.times : 0} loading={load(id)} />
      </Suspense>
    );
  };

  const provide = (children: ReactNode) => (
    <DeedProvider deed={deed}>
      {children}
      <Hint />
    </DeedProvider>
  );

  return { waiting, drawn, Section, provide };
};

test(
  "whatever a page makes anew on every render, and in whatever order it comes, there is an end",
  { timeout: 40_000 + LIVES * 60 },
  async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(DETAILS, { minLength: 1, maxLength: 3 }),
        fc.boolean(),
        fc.infiniteStream(fc.nat(5)),
        async (all, isStrict, order) => {
          const { waiting, drawn, Section, provide } = createPage();
          const most = all.length * MOST * (isStrict ? 2 : 1);
          const wrapper = isStrict ? StrictMode : Fragment;

          const sections = all.map((details, index) => ({
            details,
            section: (
              <Section key={index} details={details} id={`note ${index}`} />
            ),
          }));

          try {
            await act(async () => {
              render(
                provide(
                  sections.flatMap(({ details, section }) => {
                    if (details.isInOwnRoot) {
                      return [];
                    }

                    return section;
                  }),
                ),
                { wrapper },
              );

              for (const { details, section } of sections) {
                if (details.isInOwnRoot) {
                  render(provide(section), { wrapper });
                }
              }
            });

            for (const next of order) {
              const open = Array.from(waiting)[next % waiting.size];

              if (open === undefined || drawn.times > most) {
                break;
              }

              waiting.delete(open);

              await act(async () => {
                open();
              });
            }

            expect(drawn.times).toBeLessThanOrEqual(most);
          } finally {
            cleanup();
          }
        },
      ),
      { numRuns: LIVES, seed: SEED },
    );
  },
);
