// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import fc from "fast-check";
import {
  Activity,
  StrictMode,
  Suspense,
  use,
  useLayoutEffect,
  useSyncExternalStore,
} from "react";
import type { ReactNode } from "react";
import { DeedProvider } from "src/context/DeedProvider";
import { createCounter } from "src/hooks/createCounter.fixture";
import { createNotes } from "src/hooks/hooks.fixture";
import { useOn } from "src/hooks/useOn";
import { useSelect } from "src/hooks/useSelect";
import { expect, test } from "vitest";

const { env } = process;

const LIVES = Number(env["DEED_LIVES"] ?? 200);
const SEED = env["DEED_SEED"] === undefined ? 7 : Number(env["DEED_SEED"]);

/** What a component waits for, until somebody opens it. */
const createGate = () => {
  let open = () => {};

  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });

  return {
    promise,
    open: () => {
      open();
    },
  };
};

/** The note of whoever loads something about the label that is selected, as a preview does it. */
const LOADS = "loads";

/** One component that selects a note, a label, both or nothing, and what is in it. */
type Node = {
  key: number;
  /** With another one it is a new component in the same place. */
  life: number;
  note: string | null;
  label: string | null;
  isWaiting: boolean;
  isHidden: boolean;
  inside: Node[];
};

/** So rarely that many stay where they are from one step to the next. */
const rarely = fc.nat(4).map((one) => one === 0);

const createNodes = (depth: number): fc.Arbitrary<Node[]> =>
  fc
    .uniqueArray(
      fc.record({
        key: fc.nat(3),
        life: rarely.map(Number),
        note: fc.option(fc.constantFrom("1", "2", "3", "4", "5", LOADS), {
          freq: 3,
        }),
        label: fc.option(fc.constantFrom("a", "b", "c"), { freq: 2 }),
        isWaiting: rarely,
        isHidden: rarely,
        inside: depth === 0 ? fc.constant<Node[]>([]) : createNodes(depth - 1),
      }),
      { selector: ({ key }) => key, maxLength: 3, size: "max" },
    )
    // Whoever loads something about a label must not hide it meanwhile, or it would hide what it shows, by turns.
    .map((nodes) =>
      nodes.map((node) => {
        if (node.note === LOADS) {
          return { ...node, label: null, inside: [] };
        }

        return node;
      }),
    )
    // Those that stay keep their order. One that only moves is not a new one for React, and nobody hears of it.
    .map((nodes) =>
      [0, 1, 2, 3].flatMap((key) => nodes.filter((node) => node.key === key)),
    );

/** Counts whoever begins to say something, a component or code. */
const createClock = () => {
  const came = new Map<string, number>();
  let now = 0;

  return {
    come: (who: string) => {
      now += 1;
      came.set(who, now);
    },
    leave: (who: string) => {
      came.delete(who);
    },
    /** Who has begun last. */
    readLast: () =>
      Array.from(came)
        .sort((a, b) => a[1] - b[1])
        .at(-1)?.[0],
  };
};

type Gates = Map<string, ReturnType<typeof createGate>>;

/** Nothing that happens to a few components makes them render so often, unless it never ends. */
const MANY = 2000;

const createApp = () => ({
  ...createNotes(),
  /** Who selects a note, and who finds something. Code may answer in between. */
  selecting: createClock(),
  finding: createClock(),
  gates: new Map<string, ReturnType<typeof createGate>>(),
  notes: new Map<string, Promise<string>>(),
  drawn: createCounter({ most: MANY }),
});

type App = ReturnType<typeof createApp>;

/** The gate of whoever does not wait. */
const OPEN = "";

/** What code says, and who it is for the clock. */
const CODE = "code";

const findGate = (gates: Gates, at: string) => {
  const gate = gates.get(at) ?? createGate();

  gates.set(at, gate);

  return gate;
};

/** Loads each note once, as a library would do it. */
const load = ({ notes }: App, label: string) => {
  const note = notes.get(label) ?? Promise.resolve(`about ${label}`);

  notes.set(label, note);

  return note;
};

type PartProps = { app: App; at: string; node: Node };

const useClock = (
  clock: ReturnType<typeof createClock>,
  at: string,
  { isSaying }: { isSaying: boolean },
) => {
  useLayoutEffect(() => {
    if (!isSaying) {
      return;
    }

    clock.come(at);

    return () => {
      clock.leave(at);
    };
  }, [clock, at, isSaying]);
};

const Part = ({ app, at, node }: PartProps) => {
  const { note, label, isWaiting, inside } = node;
  const isSaying = note !== null;

  app.drawn.count();

  use(findGate(app.gates, isWaiting ? at : OPEN).promise);

  // Each before the word itself, because code may answer that at once.
  useClock(app.selecting, at, { isSaying });
  useSelect({ note, notes: label === null ? null : [label] });
  useClock(app.finding, at, { isSaying });
  useOn(app.deed.do.notes.find, {
    ...(note !== null && {
      run: () => {
        app.did.push(note);
      },
    }),
  });

  return (
    <div data-note={note ?? undefined} data-label={label ?? undefined}>
      <Parts app={app} at={at} nodes={inside} />
    </div>
  );
};

/** What it selects depends on what is selected, and it has to wait for it. */
const Loading = ({ app, at, node }: PartProps) => {
  const label = useSyncExternalStore(
    app.deed.subscribe,
    () => app.deed.selected().notes?.[0] ?? "nothing",
  );

  return (
    <Part app={app} at={at} node={{ ...node, note: use(load(app, label)) }} />
  );
};

/** React has `Activity` since 19.2. Before that, what is hidden is not there. */
const Shown = ({
  isHidden,
  children,
}: {
  isHidden: boolean;
  children: ReactNode;
}) => {
  if (env["DEED_OLDER"] !== "react-19.0") {
    return (
      <Activity mode={isHidden ? "hidden" : "visible"}>{children}</Activity>
    );
  }

  return <div>{isHidden ? null : children}</div>;
};

const Parts = ({ app, at, nodes }: { app: App; at: string; nodes: Node[] }) =>
  nodes.map((node) => {
    const name = `${node.key}-${node.life}`;
    const One = node.note === LOADS ? Loading : Part;

    return (
      <Shown key={name} isHidden={node.isHidden}>
        <Suspense>
          <One app={app} at={`${at}.${name}`} node={node} />
        </Suspense>
      </Shown>
    );
  });

/** The document has the order of the tree. */
const readLast = (container: HTMLElement, name: "note" | "label") =>
  Array.from(container.querySelectorAll<HTMLElement>(`[data-${name}]`))
    .filter((one) => {
      for (
        let above: HTMLElement | null = one;
        above !== null;
        above = above.parentElement
      ) {
        if (above.style.display === "none") {
          return false;
        }
      }

      return true;
    })
    .at(-1)?.dataset[name];

test(
  "whoever is last on the screen is heard, whatever came, left, waited or was hidden before, and what code said in between",
  { timeout: 40_000 + LIVES * 100 },
  async () => {
    await fc.assert(
      fc.asyncProperty(
        // Back and forth between a few of them, so that many are still there when others come and leave.
        fc.array(createNodes(2), { minLength: 3, maxLength: 3 }),
        fc.array(
          fc.record({
            scene: fc.nat(2),
            isOpening: fc.boolean(),
            code: fc.constantFrom("speaks", "stops", "is still"),
            isAnswering: rarely,
          }),
          { minLength: 1, maxLength: 8 },
        ),
        fc.boolean(),
        async (scenes, frames, isStrict) => {
          const app = createApp();
          const { gates, selecting, finding } = app;

          findGate(gates, OPEN).open();

          const draw = (nodes: Node[]) => (
            <DeedProvider deed={app.deed}>
              <Parts app={app} at="" nodes={nodes} />
            </DeedProvider>
          );

          const { container, rerender } = render(null, {
            wrapper: isStrict ? StrictMode : ({ children }) => children,
          });

          /** Code selects a note and finds something too, until it stops. */
          let stop = () => {};

          const speak = () => {
            stop();

            const leaves = [
              app.deed.select({ note: CODE }),
              app.deed.do.notes.find.on({
                run: () => {
                  app.did.push(CODE);
                },
              }),
            ];

            selecting.come(CODE);
            finding.come(CODE);

            stop = () => {
              selecting.leave(CODE);
              finding.leave(CODE);

              stop = () => {};

              for (const leave of leaves) {
                leave();
              }
            };
          };

          /** Whether code answers the next thing that a component says. */
          let isAnswering = false;

          const leave = app.deed.subscribe(() => {
            if (isAnswering) {
              isAnswering = false;
              speak();
            }
          });

          // Of the components the last one in the tree, and of all the last one that has begun.
          const check = async () => {
            const last = readLast(container, "note");
            const note = selecting.readLast() === CODE ? CODE : last;
            const found = finding.readLast() === CODE ? CODE : last;
            const label = readLast(container, "label");

            expect(app.deed.selected()).toEqual({
              ...(note !== undefined && { note }),
              ...(label !== undefined && { notes: [label] }),
            });

            const { status } = await app.deed.do.notes.find();

            expect([status, app.did.at(-1)]).toEqual(
              found === undefined
                ? ["absent", app.did.at(-1)]
                : ["done", found],
            );
          };

          for (const frame of frames) {
            const { scene, isOpening, code } = frame;

            app.drawn.times = 0;
            isAnswering = frame.isAnswering;

            await act(async () => {
              rerender(draw(scenes[scene] ?? []));
            });

            isAnswering = false;
            await check();

            if (isOpening) {
              await act(async () => {
                for (const { open } of gates.values()) {
                  open();
                }
              });
              await check();
            }

            if (code === "speaks") {
              speak();
            }

            if (code === "stops") {
              stop();
            }

            await check();
          }

          stop();
          leave();
          cleanup();
          expect(app.deed.selected()).toEqual({});
        },
      ),
      { numRuns: LIVES, seed: SEED },
    );
  },
);
