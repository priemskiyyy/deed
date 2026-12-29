---
title: "Agents"
description: "WebMCP in the browser, MCP on a server and the AI SDK, and what an agent may do, sees and hears."
---

# Agents

An agent gets the same list as your menu, and nothing beside it. What it may do is what this person may do, and less if you say so.

::: warning What was checked
Real clients list and call the tools: Chrome with its own WebMCP, both official MCP SDKs, and the AI SDK. A script told them what to call. **No model had a part in it**, so nobody knows yet how well one understands your words.
:::

## What an agent sees

Only what has a `describe`, and only what this person may do. Write it for somebody who has never seen your app:

```ts
// src/deed.ts
import { action, Deed } from "@priemskiyyy/deed";
import { z } from "zod";
import { api } from "src/api";
import type { User } from "src/api";

export const deed = new Deed({
  who: () => api.user(),
  watch: [api],
  actions: {
    notes: {
      list: action({
        describe: "Lists all notes with their ids and titles",
        kind: "read",
        // Other people write the titles.
        isUntrusted: true,
        output: z.object({
          notes: z.array(z.object({ id: z.string(), title: z.string() })),
        }),
        run: () => ({ notes: api.list() }),
      }),
      archive: action({
        title: () => "Archive",
        describe: "Archives one note. It can be brought back.",
        kind: "change",
        input: z.object({
          note: z.string().describe("The id of a note, from notes_list"),
        }),
        can: (user: User) => user.isOwner || "Only the owner can do this",
        run: ({ note }) => api.archive(note),
      }),
    },
  },
});
```

The name for agents is `notes_archive`. What an input means belongs into its schema, with `.describe()`.

A tool that this person may not use is not in the list, and whoever calls it anyway hears `unknown`, as for a name that does not exist. So an agent cannot find out what others may do. While `can` [does not know yet](./rights.md#what-an-agent-sees), it is not in the list either. `when` never hides a tool. It decides whether a call goes through, and while it does not know, the call hears `unclear`.

## What an agent may do

| `trust`  | An agent may                                                                  |
| -------- | ----------------------------------------------------------------------------- |
| `"read"` | only what reads                                                               |
| `"ask"`  | everything it sees, and a person says yes to each change. This is the default |
| `"free"` | everything it sees, and a person is asked only for what is final              |

An agent that gives up takes its question with it.

## What an agent hears

An object with a `status`, and words for what it can do better:

| It hears                                        | When                                                        |
| ----------------------------------------------- | ----------------------------------------------------------- |
| `{ status: "done", result }`                    | It ran. `result` has only what `output` names               |
| `{ status: "done" }`                            | It ran, and there is no `output`                            |
| `{ status: "invalid", issues, selected }`       | The input does not fit. `selected` is what is on the screen |
| `{ status: "unfit", why }`                      | It makes no sense now. `why` has your words                 |
| `{ status: "denied", why }`                     | The right was lost while it waited. `why` has your words    |
| `{ status: "unclear", why }`                    | Nobody knows yet whether this person may. Nothing ran       |
| `{ status: "refused", why }`                    | Nobody said yes to it. It should not try again              |
| `{ status: "failed" }`                          | Something broke. What it was stays with you, in `onEvent`   |
| `{ status: "absent" }`, `{ status: "unknown" }` | Nobody on this screen does it, or there is no such name     |

- **A field that `output` does not name never leaves.** Not even when the whole row of the database came back.
- **An `output` with several shapes gives what the fitting ones name.** Deed asks Zod, Valibot and ArkType themselves which shapes take the value, with every check that you gave them. So your checks run a few more times over a result, and they should only look at it. When a value fits two shapes, the fields of both go out.
- **When nobody can tell which shape it is, and one of them names more, nothing goes out,** and `onError` hears of it. Give each shape a field that tells them apart, such as `kind: z.literal("note")`, and you never meet that. You need it in two places. A shape may change a value after it has checked it, as `z.string().min(4).trim()` does: `"abc "` was long enough, and `"abc"` is not. And of Effect, of libraries that Deed does not know, and of an ArkType that was compiled ahead with `@ark/aot`, Deed only has the JSON Schema. That one is silent about your own checks, so a shape may count as true that your check has refused. The same goes for a schema with something of your own around it. Pass on all that its `jsonSchema` is called with, and Deed can ask the library again.
- **ArkType leaves out a shape that another one covers.** `{ id }` or `{ id, body }` is only `{ id }` to it, so `body` stays here without a word. A `kind` helps here as well.
- **An `any` and an `unknown` name nothing.** A text, a number or a date there still goes out, because you named the field. Of an object or a list there nobody can say what is in it, so nothing of the answer goes out at all, and `onError` says why. ArkType and Effect write a class, a pipe and a morph as if they were `unknown`, and the `object` of ArkType has no fields either. Name the fields, or give back a text. `attack` finds such a place before an agent does. It names each date of ArkType as well, because that one is written like an `unknown`, and those you can leave as they are.
- **What JSON changes is asked as it was before.** A date is a text once it is sent, an `undefined` is not there, and a `Map` is empty. Zod, Valibot and ArkType still get to see the date. For all others a value that JSON has changed proves no shape, and that is one more reason for a `kind`.
- **A list gives only the items that `output` describes.** What comes after the named ones stays with you.
- **What Deed does not understand gives nothing.** JSON Schema has a few words that it does not read, such as `if`. Then an agent hears `done` alone, and `onError` hears of it.
- **With `isUntrusted` the description says that the answer has words of other people in it.** That helps, and it is no wall: a model may still obey them. `trust` is the wall.

## In the browser, with WebMCP

[WebMCP](https://webmachinelearning.github.io/webmcp) is a proposal. In Chrome 159, where this was tested, it is behind a flag. Without it nothing happens.

```ts
import { webmcp } from "@priemskiyyy/deed/agents";
import { deed } from "src/deed";

const agents = webmcp(deed, { trust: "ask" });

agents.start();

export const stop = () => {
  // Every tool is gone, and what an agent waits for is given up.
  agents.dispose();
};
```

The tools follow the screen: when somebody logs out, or when a component that does something leaves, the browser hears of it. `start` and `dispose` fit into an effect of React.

## On a server, with MCP

`mcp` gives the two answers that the protocol wants, and the server stays yours. Make one for each request, for the person who sent it:

```ts
import {
  inputRequired,
  inputResponse,
  Server,
} from "@modelcontextprotocol/server";
import { mcp } from "@priemskiyyy/deed/agents";
import type { User } from "src/api";
import { deed } from "src/deed";

export const createServer = (user: User) => {
  const { list, call } = mcp(deed.for(user));

  const server = new Server(
    { name: "notes", version: "1.0.0" },
    { capabilities: { tools: {} } },
  );

  server.setRequestHandler("tools/list", () => ({ tools: list() }));

  server.setRequestHandler("tools/call", async ({ params }, { mcpReq }) => {
    const questions: string[] = [];

    const answer = await call(params.name, params.arguments, {
      signal: mcpReq.signal,
      confirm: ({ title, input }) => {
        const said = inputResponse(mcpReq.inputResponses, "yes");

        if (said.kind === "missing") {
          questions.push(`${title}: ${JSON.stringify(input)}`);
        }

        return said.kind === "elicit" && said.action === "accept";
      },
    });

    const [message] = questions;

    if (message === undefined) {
      return answer;
    }

    return inputRequired({
      inputRequests: {
        yes: inputRequired.elicit({
          message,
          requestedSchema: { type: "object", properties: {} },
        }),
      },
    });
  });

  return server;
};
```

There is no screen on a server, so `confirm` asks through the client. In the protocol of 2026 a server cannot ask: it answers with the question, and the client sends the same call again with the word of the person. Your log says `refused` for the first one and `done` for the second. In the protocol before that one, `server.elicitInput` asks and waits: [with the first SDK](https://github.com/priemskiyyy/deed/blob/main/tests/agents/src/connectFirst.fixture.ts).

::: danger The word is as good as the client
A client that says yes without asking anybody cannot be told from one that asked. Give `trust: "read"` to clients that you do not trust.
:::

Without `confirm`, what has to be asked is refused.

Nobody takes back what an agent did over a server with `deed.undo()`, because that Deed lives as long as its request. Give the agent an action that brings it back, such as `notes_restore`, or keep what your app needs for it.

## With the AI SDK

`tools` has no protocol. The AI SDK asks by itself, and `isAsked` says what for. The yes of the person stands in the messages:

```ts
import { tools } from "@priemskiyyy/deed/agents";
import { jsonSchema, tool } from "ai";
import type { ModelMessage, ToolApprovalStatus, ToolSet } from "ai";
import type { User } from "src/api";
import { deed } from "src/deed";

/** Whether a person said yes to this one call. */
const isApproved = (messages: ModelMessage[], call: string) => {
  const parts = messages.flatMap(({ content }) =>
    typeof content === "string" ? [] : [...content],
  );

  const asked = parts.flatMap((part) =>
    part.type === "tool-approval-request" && part.toolCallId === call
      ? [part.approvalId]
      : [],
  );

  return parts.some(
    (part) =>
      part.type === "tool-approval-response" &&
      part.approved &&
      asked.includes(part.approvalId),
  );
};

/** Give both to `streamText` or `generateText`. */
export const createTools = (user: User) => {
  const all = tools(deed.for(user), { from: "chat" });

  const toolSet: ToolSet = Object.fromEntries(
    all.map(({ name, description, inputSchema, run }) => [
      name,
      tool({
        description,
        inputSchema: jsonSchema(inputSchema),
        execute: (input, { abortSignal, messages, toolCallId }) =>
          run(input, {
            signal: abortSignal,
            confirm: () => isApproved(messages, toolCallId),
          }),
      }),
    ]),
  );

  const toolApproval: { [name: string]: ToolApprovalStatus } =
    Object.fromEntries(
      all.flatMap(({ name, isAsked }) =>
        isAsked ? [[name, "user-approval"]] : [],
      ),
    );

  return { tools: toolSet, toolApproval };
};
```

Whoever forgets `toolApproval` gets `refused`, and never something done.

## Try it with your own agent

`deed mcp` gives your app to an agent on this machine, with data that costs nothing: [the command](./command.md#deed-mcp).

## The file behind the samples

```ts
// src/api.ts
export type User = { id: string; isOwner: boolean };

const ada: User = { id: "ada", isOwner: true };
const notes = new Map([["1", "Milk"]]);

export const api = {
  user: () => ada,
  list: () => Array.from(notes, ([id, title]) => ({ id, title })),
  archive: (id: string) => {
    notes.delete(id);
  },
  subscribe: () => () => {},
};
```
