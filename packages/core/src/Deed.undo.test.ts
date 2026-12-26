import { action } from "src/action";
import { Deed } from "src/Deed";
import { createNotes, sleep } from "src/Deed.fixture";
import { createDeferred } from "src/internal/createDeferred";
import { describe, expect, test } from "vitest";

test("the last first, once each, and it is said what", async () => {
  const { deed, did, events } = createNotes();

  await deed.do.notes.archive({ note: "1" });

  const second = await deed.do.notes.archive({ note: "2" });

  expect(deed.last()).toMatchObject({
    action: "notes.archive",
    title: "Archive",
  });
  expect(deed.last()).toBe(deed.last());

  if (second.status !== "done") {
    throw new Error("It has to be done.");
  }

  await Promise.all([second.undo?.(), second.undo?.(), deed.undo()]);
  await deed.undo();

  expect(await deed.undo()).toBe(null);
  // Long after, it still works only once.
  expect(await second.undo?.()).toEqual({ status: "done" });
  expect(did).toEqual(["archive 1 ada", "archive 2 ada", "back 2", "back 1"]);
  expect(events.slice(2)).toEqual([
    "notes.archive undo done",
    "notes.archive undo done",
  ]);
});

test("whoever listens hears that there is nothing left to take back", async () => {
  const deed = new Deed({
    actions: {
      a: { b: action({ title: () => "b", run: () => {}, undo: () => {} }) },
    },
  });

  await deed.do.a.b();

  const seen: unknown[] = [];

  deed.subscribe(() => {
    seen.push(deed.last());
  });
  await deed.undo();

  expect(seen).toEqual([null]);
});

test("an undo that fails can be tried again", async () => {
  const { deed, now, notes, errors } = createNotes();

  await deed.do.notes.archive({ note: "1" });
  now.isDown = true;

  expect(await deed.undo()).toMatchObject({ status: "failed" });
  expect(errors).toEqual(["Error: offline"]);
  expect(deed.last()).not.toBe(null);

  now.isDown = false;

  expect(await deed.undo()).toEqual({ status: "done" });
  expect(notes.get("1")?.isArchived).toBe(false);
  expect(deed.last()).toBe(null);
});

test("what has no undo has nothing to take back", async () => {
  const { deed } = createNotes();

  expect(await deed.do.notes.merge({ note: "3" })).toMatchObject({
    status: "done",
    undo: null,
  });
  expect(deed.last()).toBe(null);
});

test("fifty steps, and not more", async () => {
  const back: number[] = [];
  let count = 0;

  const deed = new Deed({
    actions: {
      a: {
        b: action({
          title: () => "x",
          run: () => {
            count += 1;

            return count;
          },
          undo: (_, step) => back.push(step),
        }),
      },
    },
  });

  for (const _ of Array.from({ length: 52 })) {
    await deed.do.a.b();
  }

  while ((await deed.undo()) !== null) {
    // Until there is none.
  }

  expect([back.length, back.at(0), back.at(-1)]).toEqual([50, 52, 3]);
});

describe("somebody else is here", () => {
  const createSecret = () => {
    const { promise, resolve } = createDeferred<string>();
    const now = { who: "ada" };
    const did: string[] = [];

    const deed = new Deed({
      who: () => now.who,
      actions: {
        a: {
          b: action({
            title: () => "x",
            can: (who: string) => who === "ada" || "Only Ada",
            run: () => promise,
            undo: () => did.push("back"),
          }),
        },
      },
    });

    return { deed, now, did, resolve };
  };

  test("they take nothing back, and answer nothing", async () => {
    const { deed, now, did } = createNotes();

    await deed.do.notes.archive({ note: "1" });

    const stop = deed.draw();
    const asked = deed.do.notes.remove({ note: "2" });

    await sleep();
    now.user = { id: "bob", isOwner: true };
    deed.reset();

    expect(deed.last()).toBe(null);
    expect(await deed.undo()).toBe(null);
    expect(await asked).toEqual({ status: "refused" });
    expect(deed.question()).toBe(null);
    expect(did).toEqual(["archive 1 ada"]);

    stop();
  });

  test("a question of their own function is answered too late", async () => {
    const { promise, resolve } = createDeferred<boolean>();
    const { deed, did } = createNotes({ confirm: () => promise });
    const asked = deed.do.notes.remove({ note: "2" });

    await sleep();
    deed.reset();
    resolve(true);

    expect(await asked).toEqual({ status: "refused" });
    expect(did).toEqual([]);
  });

  test("a yes of the last person does nothing for them", async () => {
    const { deed, did } = createNotes();
    const stop = deed.draw();
    const asked = deed.do.notes.remove({ note: "2" });

    deed.question()?.answer(true);
    deed.reset();

    expect(await asked).toEqual({ status: "refused" });
    expect(did).toEqual([]);
    stop();
  });

  test("a run that ends now leaves them no undo", async () => {
    const { deed, resolve } = createSecret();
    const running = deed.do.a.b();

    deed.reset();
    resolve("the secret of ada");

    // Whoever began it still hears what came of it.
    expect(await running).toEqual({
      status: "done",
      result: "the secret of ada",
      undo: null,
    });
    expect(deed.last()).toBe(null);
  });

  test("they do not get the answer of the last one", async () => {
    const { deed, now, resolve } = createSecret();
    const first = deed.do.a.b();

    now.who = "bob";
    deed.reset();

    const second = deed.do.a.b();

    resolve("the secret of ada");
    await first;

    expect(await second).toEqual({ status: "denied", why: "Only Ada" });
  });

  test("an undo that was kept does nothing", async () => {
    const { deed, did, resolve } = createSecret();

    resolve("done");

    const outcome = await deed.do.a.b();

    deed.reset();

    if (outcome.status !== "done") {
      throw new Error("It has to be done.");
    }

    expect(await outcome.undo?.()).toMatchObject({
      status: "failed",
      error: { code: "SOMEBODY_ELSE" },
    });
    expect(did).toEqual([]);
  });
});

test("whoever takes back what they saw takes back nothing else", async () => {
  const { deed, did } = createNotes();

  await deed.do.notes.archive({ note: "1" });

  const seen = deed.last();

  // An agent is quicker than the finger on the button.
  await deed.run("notes.archive", { note: "2" }, { from: "agent" });
  did.length = 0;

  expect(await seen?.undo()).toEqual({ status: "done" });
  expect(did).toEqual(["back 1"]);
  expect(deed.last()?.action).toBe("notes.archive");
});
