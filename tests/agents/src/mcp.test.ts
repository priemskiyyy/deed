import { connectFirst } from "src/connectFirst.fixture";
import { connectSecond } from "src/connectSecond.fixture";
import { ADA, BOB, createNotes } from "src/createNotes.fixture";
import { describe, expect, test, vi } from "vitest";

/** Whoever is asked and never says anything. */
const NEVER = () => new Promise<never>(() => {});

// Every client checks an answer against the `outputSchema` of its tool, and throws if it does not fit.
describe.each([
  { name: "the first SDK", connect: connectFirst },
  {
    name: "the second SDK, in the protocol of 2026",
    connect: connectSecond({ pin: "2026-07-28" }),
  },
])("$name", ({ connect }) => {
  test("lists what this person may do", async () => {
    const { deed } = createNotes();
    const ada = await connect(deed.for(ADA));
    const bob = await connect(deed.for(BOB));
    const { tools } = await ada.list();

    expect(tools).toMatchObject([
      { name: "notes_list", annotations: { readOnlyHint: true } },
      {
        name: "notes_archive",
        title: "Archive",
        annotations: { readOnlyHint: false, destructiveHint: false },
      },
      { name: "notes_remove", annotations: { destructiveHint: true } },
      { name: "notes_export", annotations: { readOnlyHint: true } },
    ]);
    expect((await bob.list()).tools.map(({ name }) => name)).toEqual([
      "notes_list",
      "notes_export",
    ]);

    await ada.stop();
    await bob.stop();
  });

  test("answers what `output` names, and nothing else", async () => {
    const { deed } = createNotes();
    const { list, call, stop } = await connect(deed.for(ADA));

    // Only whoever read the list knows the schemas to check with.
    await list();

    expect(await call("notes_list", {})).toMatchObject({
      isError: false,
      structuredContent: {
        status: "done",
        result: {
          notes: [
            { id: "1", title: "Note 1" },
            { id: "2", title: "Note 2" },
          ],
        },
      },
    });
    expect(JSON.stringify(await call("notes_list", {}))).not.toContain(
      "ada@notes.test",
    );

    await stop();
  });

  test("a person reads what it is about, and says yes", async () => {
    const { deed, did, errors, events } = createNotes();
    const asked: string[] = [];

    const { call, stop } = await connect(deed.for(ADA), {
      answer: (message) => {
        asked.push(message);

        return "accept";
      },
    });

    expect(await call("notes_remove", { note: "1" })).toMatchObject({
      isError: false,
      structuredContent: { status: "done" },
    });
    expect(asked).toEqual(['Delete for good: {"note":"1"}']);
    expect(did).toEqual(["ada deleted 1"]);
    expect(events.at(-1)).toBe("ada notes.remove mcp done");
    expect(errors).toEqual([]);

    await stop();
  });

  test.each<"decline" | "cancel">(["decline", "cancel"])(
    "a person says no: %s",
    async (answer) => {
      const { deed, did } = createNotes();

      const { call, stop } = await connect(deed.for(ADA), {
        answer: () => answer,
      });

      expect(await call("notes_remove", { note: "1" })).toMatchObject({
        isError: true,
        structuredContent: { status: "refused" },
      });
      expect(did).toEqual([]);

      await stop();
    },
  );

  test("why not is said, what broke is not", async () => {
    const { deed, did, errors } = createNotes();

    const { call, stop } = await connect(deed.for(ADA), {
      answer: () => "accept",
    });

    const bob = await connect(deed.for(BOB), { answer: () => "accept" });

    await call("notes_archive", { note: "1" });

    expect(await call("notes_archive", { note: "1" })).toMatchObject({
      isError: true,
      structuredContent: { status: "unfit", why: "It is archived already" },
    });
    expect(await call("notes_archive", {})).toMatchObject({
      isError: true,
      structuredContent: { status: "invalid" },
    });

    const broken = await call("notes_archive", { note: "9" });

    expect(broken).toMatchObject({
      isError: true,
      structuredContent: { status: "failed" },
    });
    expect(JSON.stringify(broken)).not.toContain("secret");
    expect(errors).toEqual(["Error: secret: no such row in notes_table"]);

    // It is not in the list of Bob, and he knows the name all the same.
    expect(await bob.call("notes_archive", { note: "2" })).toMatchObject({
      isError: true,
      structuredContent: { status: "unknown" },
    });
    expect(did).toEqual(["ada archived 1"]);

    await stop();
    await bob.stop();
  });

  test("whoever gives up stops the work", async () => {
    const { deed, slow } = createNotes();
    const { call, stop } = await connect(deed.for(ADA));
    const agent = new AbortController();
    const answer = call("notes_export", {}, { signal: agent.signal });

    await vi.waitFor(() => {
      expect(slow.signal?.aborted).toBe(false);
    });
    agent.abort();
    await expect(answer).rejects.toThrow();
    await vi.waitFor(() => {
      expect(slow.signal?.aborted).toBe(true);
    });

    await stop();
  });

  test("a client that can ask nobody gets nothing done", async () => {
    const { deed, did } = createNotes();
    const { call, stop } = await connect(deed.for(ADA));

    const answer = await call("notes_remove", { note: "1" }).catch(String);

    expect(JSON.stringify(answer)).toMatch(/refused|elicitation/u);
    expect(did).toEqual([]);

    await stop();
  });
});

// In the protocol of 2026 no question stays open on a server: the client asks, and calls again.
test("whoever gives up takes the question along", async () => {
  const { deed, did } = createNotes();
  const asked = vi.fn(NEVER);
  const { call, stop } = await connectFirst(deed.for(ADA), { answer: asked });
  const agent = new AbortController();
  const answer = call("notes_remove", { note: "1" }, { signal: agent.signal });

  await vi.waitFor(() => {
    expect(asked).toHaveBeenCalledOnce();
  });
  agent.abort();
  await expect(answer).rejects.toThrow();
  expect(did).toEqual([]);

  await stop();
});

test("the second SDK also speaks the protocol from before, without a question", async () => {
  const { deed, did } = createNotes();
  const { list, call, stop } = await connectSecond("legacy")(deed.for(ADA));

  expect((await list()).tools).toHaveLength(4);
  expect(await call("notes_archive", { note: "9" })).toMatchObject({
    isError: true,
  });
  expect(did).toEqual([]);

  await stop();
});
