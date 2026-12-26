import type { AnyDeed } from "@priemskiyyy/deed/agents";
import { generateText, isStepCount } from "ai";
import type { ModelMessage } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { ADA, BOB, createNotes } from "src/createNotes.fixture";
import { createToolSet } from "src/createToolSet";
import { expect, test, vi } from "vitest";

const USAGE = {
  inputTokens: {
    total: 1,
    noCache: 1,
    cacheRead: undefined,
    cacheWrite: undefined,
  },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
};

/** A model that wants one thing, and then says that it is done. No real model has a part in this. */
const createModel = (toolName: string, input: object) => {
  let turn = 0;

  return new MockLanguageModelV4({
    doGenerate: () => {
      turn += 1;

      if (turn === 1) {
        return Promise.resolve({
          content: [
            {
              type: "tool-call",
              toolCallId: "call-1",
              toolName,
              input: JSON.stringify(input),
            },
          ],
          finishReason: { unified: "tool-calls", raw: undefined },
          usage: USAGE,
          warnings: [],
        });
      }

      return Promise.resolve({
        content: [{ type: "text", text: "There you are." }],
        finishReason: { unified: "stop", raw: undefined },
        usage: USAGE,
        warnings: [],
      });
    },
  });
};

const createChat = (deed: AnyDeed, toolName: string, input: object) => {
  const model = createModel(toolName, input);
  const messages: ModelMessage[] = [{ role: "user", content: "Tidy up" }];

  const send = async (abortSignal?: AbortSignal) => {
    const result = await generateText({
      model,
      ...createToolSet(deed),
      messages,
      stopWhen: isStepCount(3),
      ...(abortSignal !== undefined && { abortSignal }),
    });

    messages.push(...result.responseMessages);

    return result;
  };

  return { model, messages, send };
};

test("the model sees what this person may do, and hears what `output` names", async () => {
  const { deed } = createNotes();
  const { model, send } = createChat(deed.for(BOB), "notes_list", {});
  const { text, steps } = await send();

  expect(text).toBe("There you are.");
  expect(model.doGenerateCalls[0]?.tools).toMatchObject([
    { name: "notes_list", inputSchema: { type: "object" } },
    { name: "notes_export" },
  ]);
  expect(steps[0]?.toolResults[0]?.output).toEqual({
    status: "done",
    result: {
      notes: [
        { id: "1", title: "Note 1" },
        { id: "2", title: "Note 2" },
      ],
    },
  });
});

test.each([
  { isYes: true, did: ["ada deleted 1"] },
  { isYes: false, did: [] },
])("a person is asked by the SDK: $isYes", async ({ isYes, did }) => {
  const notes = createNotes();

  const { messages, send } = createChat(notes.deed.for(ADA), "notes_remove", {
    note: "1",
  });

  const { content } = await send();

  expect(notes.did).toEqual([]);

  messages.push({
    role: "tool",
    content: content.flatMap((part) => {
      if (part.type !== "tool-approval-request") {
        return [];
      }

      return [
        {
          type: "tool-approval-response",
          approvalId: part.approvalId,
          approved: isYes,
        },
      ];
    }),
  });

  expect((await send()).text).toBe("There you are.");
  expect(notes.did).toEqual(did);
});

test("whoever forgets to ask gets nothing done", async () => {
  const { deed, did } = createNotes();
  const { tools } = createToolSet(deed.for(ADA));

  const { steps } = await generateText({
    model: createModel("notes_remove", { note: "1" }),
    tools,
    prompt: "Tidy up",
    stopWhen: isStepCount(3),
  });

  expect(steps[0]?.toolResults[0]?.output).toMatchObject({ status: "refused" });
  expect(did).toEqual([]);
});

test("whoever closes the chat stops the work", async () => {
  const { deed, slow } = createNotes();
  const { send } = createChat(deed.for(ADA), "notes_export", {});
  const chat = new AbortController();
  const answer = expect(send(chat.signal)).rejects.toThrow();

  await vi.waitFor(() => {
    expect(slow.signal?.aborted).toBe(false);
  });
  chat.abort();
  await vi.waitFor(() => {
    expect(slow.signal?.aborted).toBe(true);
  });
  await answer;
});
