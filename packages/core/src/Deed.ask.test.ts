import { runInNewContext } from "node:vm";
import { type } from "arktype";
import { action } from "src/action";
import { Deed } from "src/Deed";
import { createNotes, sleep } from "src/Deed.fixture";
import { createDeferred } from "src/internal/createDeferred";
import { describe, expect, test } from "vitest";
import { z } from "zod";

test("what is final waits for a yes, one question after the other", async () => {
  const { deed, did } = createNotes();
  const stop = deed.draw();
  const one = deed.do.notes.remove({ note: "1" });
  const two = deed.do.notes.remove({ note: "2" });

  await sleep();

  const first = deed.question();

  expect(first).toMatchObject({
    action: "notes.remove",
    title: "Delete for good",
    input: { note: "1" },
    from: "code",
  });
  expect(did).toEqual([]);

  first?.answer(false);
  first?.answer(true);

  expect(deed.question()).toMatchObject({ input: { note: "2" } });

  deed.question()?.answer(true);

  expect(await one).toEqual({ status: "refused" });
  expect(await two).toMatchObject({ status: "done" });
  expect(did).toEqual(["delete 2"]);

  stop();
});

test("where nobody can be asked, the answer is no, and the app hears why", async () => {
  const { deed, did, errors } = createNotes();

  expect(await deed.do.notes.remove({ note: "1" })).toEqual({
    status: "refused",
  });
  expect(did).toEqual([]);
  expect(errors).toEqual([
    'DeedError: Deed: nobody can be asked about "notes.remove". Mount a component with useQuestion, or give a `confirm`.',
  ]);
});

test("whoever draws is gone, and React may come back at once", async () => {
  const { deed } = createNotes();
  const stop = deed.draw();
  const asked = deed.do.notes.remove({ note: "1" });

  await sleep();
  stop();

  const again = deed.draw();

  await sleep(2);

  expect(deed.question()).not.toBe(null);

  again();
  again();

  expect(await asked).toEqual({ status: "refused" });
});

test("what is answered is gone at once, also while it still runs", async () => {
  const { deed, now } = createNotes();
  const seen: unknown[] = [];

  now.slow = 5;
  deed.draw();

  const running = deed.do.notes.remove({ note: "1" });

  deed.subscribe(() => {
    seen.push(deed.question());
  });
  deed.question()?.answer(true);

  expect(seen).toEqual([null]);
  expect(await running).toMatchObject({ status: "done" });
});

test("an agent that gives up takes its question with it", async () => {
  const { deed, did } = createNotes();
  const ending = new AbortController();
  const stop = deed.draw();

  const asked = deed.run(
    "notes.remove",
    { note: "1" },
    { from: "webmcp", signal: ending.signal },
  );

  await sleep();
  ending.abort();

  expect(await asked).toEqual({ status: "refused" });
  expect(deed.question()).toBe(null);
  expect(did).toEqual([]);

  stop();
});

test("somebody took long to answer, and it makes no sense any more", async () => {
  const { deed, did, notes } = createNotes();
  const stop = deed.draw();

  const asked = deed.run(
    "notes.archive",
    { note: "1" },
    { from: "webmcp", isAsked: true },
  );

  await sleep();
  notes.set("1", { id: "1", isArchived: true, isDouble: false });
  deed.question()?.answer(true);

  expect(await asked).toEqual({ status: "unfit", why: "It is archived" });
  expect(did).toEqual([]);

  stop();
});

test("somebody took long to answer, and may not do it any more", async () => {
  const { deed, did, now } = createNotes();
  const stop = deed.draw();

  const asked = deed.run(
    "notes.archive",
    { note: "1" },
    { from: "webmcp", isAsked: true },
  );

  await sleep();
  now.user = { id: "ada", isOwner: false };
  deed.question()?.answer(true);

  expect(await asked).toEqual({ status: "denied", why: "Only the owner" });
  expect(did).toEqual([]);

  stop();
});

test("whoever only reads is never asked", async () => {
  const { deed } = createNotes({ confirm: () => false });

  expect(
    await deed.run("notes.list", {}, { from: "webmcp", isAsked: true }),
  ).toMatchObject({ status: "done" });
});

test("with a function of your own, also one that breaks", async () => {
  const asked: unknown[] = [];

  const { deed, did, errors } = createNotes({
    confirm: async ({ input }) => {
      asked.push(input);

      if (asked.length === 3) {
        throw new Error("closed");
      }

      return asked.length === 1;
    },
  });

  const outcomes = await Promise.all(
    ["1", "2", "3"].map((note) => deed.do.notes.remove({ note })),
  );

  expect(outcomes.map(({ status }) => status)).toEqual([
    "done",
    "refused",
    "refused",
  ]);
  expect(asked).toEqual([{ note: "1" }, { note: "2" }, { note: "3" }]);
  expect(did).toEqual(["delete 1"]);
  expect(errors).toEqual(["Error: closed"]);
  // It answers by itself, so there is nothing to draw.
  expect(deed.question()).toBe(null);
});

test("only a yes is a yes", async () => {
  const read: (text: string) => boolean = JSON.parse;
  const { deed, did } = createNotes({ confirm: () => read('"no"') });

  expect(await deed.do.notes.remove({ note: "1" })).toEqual({
    status: "refused",
  });
  expect(did).toEqual([]);
});

test("somebody gives up while the rules are asked, and nobody is asked any more", async () => {
  const agent = new AbortController();
  const asked: string[] = [];

  const deed = new Deed({
    confirm: ({ title }) => {
      asked.push(title);

      return true;
    },
    actions: {
      a: {
        b: action({
          describe: "Deletes everything for good",
          kind: "final",
          when: () => {
            agent.abort();

            return true;
          },
          run: () => {},
        }),
      },
    },
  });

  expect(
    await deed.run("a.b", {}, { from: "agent", signal: agent.signal }),
  ).toEqual({ status: "refused" });
  expect(asked).toEqual([]);
});

test("a question without a title is asked in the words for agents", async () => {
  const deed = new Deed({
    actions: {
      a: {
        b: action({
          describe: "Deletes everything for good",
          kind: "final",
          run: () => {},
        }),
      },
    },
  });

  const stop = deed.draw();
  const answer = deed.do.a.b();

  expect(deed.question()?.title).toBe("Deletes everything for good");
  stop();
  expect(await answer).toEqual({ status: "refused" });
});

describe("while an agent asks", () => {
  const ask = ({ deed }: Pick<ReturnType<typeof createNotes>, "deed">) =>
    deed.run("notes.archive", { note: "1" }, { from: "agent", isAsked: true });

  test("a person who presses the button does it, and waits for no answer", async () => {
    const app = createNotes();
    const { deed, did } = app;
    const { archive } = deed.do.notes;

    deed.draw();

    const agent = ask(app);

    expect(archive.look({ note: "1" }).isRunning).toBe(false);

    const person = archive.press({ note: "1" });

    expect(archive.look({ note: "1" }).isRunning).toBe(true);
    expect(await person).toMatchObject({ status: "done" });

    deed.question()?.answer(true);

    // The rules are asked again, and they say that it is done.
    expect(await agent).toEqual({ status: "unfit", why: "It is archived" });
    expect(did).toEqual(["archive 1 ada"]);
  });

  test("a yes to what the person does already does it no second time", async () => {
    const app = createNotes();
    const { deed, did } = app;

    deed.draw();

    const agent = ask(app);
    const person = deed.do.notes.archive.press({ note: "1" });

    deed.question()?.answer(true);

    expect(await agent).toEqual(await person);
    expect(did).toEqual(["archive 1 ada"]);
  });

  test("whoever joins after a yes keeps it going when the first one gives up", async () => {
    const { promise, resolve } = createDeferred<void>();
    const first = new AbortController();

    const deed = new Deed({
      actions: {
        a: {
          b: action({
            describe: "Does one thing",
            kind: "change",
            run: async (_, { signal }) => {
              await promise;

              return signal.aborted;
            },
          }),
        },
      },
    });

    deed.draw();

    const agent = deed.run("a.b", {}, { from: "agent", isAsked: true });

    const other = deed.run("a.b", {}, { from: "code", signal: first.signal });

    deed.question()?.answer(true);
    await sleep();
    first.abort();
    resolve();

    expect(await agent).toMatchObject({ status: "done", result: false });
    expect(await agent).toEqual(await other);
  });

  test("a yes for somebody who gives up at the same moment does nothing", async () => {
    const { deed, did } = createNotes();
    const ending = new AbortController();

    deed.draw();

    const agent = deed.run(
      "notes.archive",
      { note: "1" },
      { from: "agent", isAsked: true, signal: ending.signal },
    );

    await sleep();
    deed.question()?.answer(true);
    ending.abort();

    expect(await agent).toEqual({ status: "refused" });
    expect(did).toEqual([]);
  });

  test("two agents with two people get two answers", async () => {
    const { deed, did } = createNotes();
    const way = { from: "agent", isAsked: true };
    const input = { note: "1" };

    const no = deed.run("notes.archive", input, {
      ...way,
      confirm: () => false,
    });

    const yes = deed.run("notes.archive", input, {
      ...way,
      confirm: () => true,
    });

    expect(await no).toEqual({ status: "refused" });
    expect(await yes).toMatchObject({ status: "done" });
    expect(did).toEqual(["archive 1 ada"]);
  });

  test("a yes is for what it was when somebody was asked", async () => {
    const did: string[] = [];

    const deed = new Deed({
      actions: {
        notes: {
          // ArkType hands on the very object that came.
          remove: action({
            title: () => "Delete",
            kind: "final",
            input: type({ note: "string", "deep?": "unknown" }),
            run: ({ note }) => {
              did.push(note);
            },
          }),
        },
      },
    });

    deed.draw();

    const ask = async (
      sent: { note: string; deep?: unknown },
      then = () => {},
    ) => {
      const answer = deed.run("notes.remove", sent, { from: "agent" });

      then();
      deed.question()?.answer(true);

      return answer;
    };

    const sent = { note: "1" };
    const deep: unknown = JSON.parse(`${"[".repeat(9000)}${"]".repeat(9000)}`);

    const changed = {
      status: "unfit",
      why: "It has changed since you were asked",
    };

    expect(
      await ask(sent, () => {
        sent.note = "2";
      }),
    ).toEqual(changed);
    // Nobody can say whether this one is still the same.
    expect(await ask({ note: "3", deep })).toEqual(changed);

    const foreign: unknown = runInNewContext("({ at: 1 })");

    expect(
      await ask({ note: "5", deep: foreign }, () => {
        runInNewContext("foreign.at = 2", { foreign });
      }),
    ).toEqual(changed);
    expect(await ask({ note: "4" })).toMatchObject({ status: "done" });
    expect(did).toEqual(["4"]);
  });

  test("what runs gets the very row that was pressed", async () => {
    type Row = { id: string };

    const rows: Row[] = [{ id: "1" }, { id: "2" }];

    const deed = new Deed({
      confirm: () => true,
      actions: {
        rows: {
          remove: action({
            title: () => "Delete",
            kind: "final",
            input: z.object({
              row: z.custom<Row>((one) => rows.some((row) => row === one)),
            }),
            run: ({ row }) => rows.indexOf(row),
          }),
        },
      },
    });

    const [, row = { id: "gone" }] = rows;
    const { remove } = deed.do.rows;

    expect(remove.look({ row }).state).toBe("ready");
    expect(await remove.press({ row })).toMatchObject({ result: 1 });
  });
});

describe("whoever brings the word of a person along", () => {
  const remove = { from: "mcp", isAsked: true };

  test("is asked instead of the screen, for this one time", async () => {
    const { deed, did } = createNotes();
    const stop = deed.draw();
    const asked: unknown[] = [];

    expect(
      await deed.run(
        "notes.remove",
        { note: "1" },
        {
          ...remove,
          confirm: (question) => {
            asked.push(question);
            // Nobody has to draw what code answers.
            expect(deed.question()).toBe(null);

            return true;
          },
        },
      ),
    ).toMatchObject({ status: "done" });
    expect(asked).toEqual([
      {
        action: "notes.remove",
        title: "Delete for good",
        input: { note: "1" },
        from: "mcp",
      },
    ]);
    expect(did).toEqual(["delete 1"]);

    const next = deed.run("notes.remove", { note: "2" }, remove);

    await sleep();
    expect(deed.question()).toMatchObject({ input: { note: "2" } });
    deed.question()?.answer(false);
    expect(await next).toEqual({ status: "refused" });

    stop();
  });

  test("is asked instead of the function of the app", async () => {
    const { deed, did } = createNotes({ confirm: () => true });

    expect(
      await deed.run(
        "notes.remove",
        { note: "1" },
        { ...remove, confirm: () => false },
      ),
    ).toEqual({ status: "refused" });
    expect(did).toEqual([]);
  });

  test("still waits when the screen is gone, and not after the person left", async () => {
    const { deed, did } = createNotes();
    const stop = deed.draw();
    const { promise, resolve } = createDeferred<boolean>();

    const ask = (note: string) =>
      deed.run("notes.remove", { note }, { ...remove, confirm: () => promise });

    const drawn = deed.run("notes.remove", { note: "3" }, remove);
    const first = ask("1");

    await sleep();
    stop();
    expect(await drawn).toEqual({ status: "refused" });

    const second = Promise.race([first, sleep(5)]);

    expect(await second).toBe(undefined);

    deed.reset();
    expect(await first).toEqual({ status: "refused" });
    resolve(true);
    await sleep();
    expect(did).toEqual([]);
  });
});
