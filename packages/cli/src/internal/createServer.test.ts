import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport } from "@modelcontextprotocol/server";
import { action, Deed } from "@priemskiyyy/deed";
import { createServer } from "src/internal/createServer";
import { expect, test, vi } from "vitest";
import { z } from "zod";

const connect = async (answer: "accept" | "decline" | null) => {
  const rights = { canWrite: true };
  const did: string[] = [];
  const said: string[] = [];
  const lists: string[][] = [];

  const deed = new Deed({
    actions: {
      notes: {
        write: action({
          title: () => "Write",
          describe: "Writes one note",
          kind: "change",
          input: z.object({ text: z.string().describe("What it says") }),
          can: () => rights.canWrite || "Not today",
          run: ({ text }) => {
            did.push(text);
          },
        }),
        count: action({ describe: "Counts them", kind: "read", run: () => {} }),
      },
    },
  });

  const server = createServer(deed, {
    trust: "ask",
    log: (line) => {
      said.push(line);
    },
  });

  const client = new Client(
    { name: "agent", version: "1.0.0" },
    {
      capabilities: answer === null ? {} : { elicitation: {} },
      listChanged: {
        tools: {
          debounceMs: 0,
          onChanged: (_, tools) => {
            lists.push(tools?.map(({ name }) => name) ?? []);
          },
        },
      },
    },
  );

  if (answer !== null) {
    client.setRequestHandler("elicitation/create", () => ({
      action: answer,
      content: {},
    }));
  }

  const [near, far] = InMemoryTransport.createLinkedPair();

  await server.connect(far);
  await client.connect(near);

  return { deed, client, rights, did, said, lists };
};

const WRITE = { name: "notes_write", arguments: { text: "Milk" } };

test("it asks the client, and the client asks a person", async () => {
  const { client, did, said } = await connect("accept");

  expect(await client.callTool(WRITE)).toMatchObject({ isError: false });
  expect(did).toEqual(["Milk"]);
  expect(said).toEqual(["notes_write: asks a person", "notes_write: done"]);
});

test("a no is a no", async () => {
  const { client, did, said } = await connect("decline");

  expect(await client.callTool(WRITE)).toMatchObject({ isError: true });
  expect(did).toEqual([]);
  expect(said).toEqual(["notes_write: asks a person", "notes_write: refused"]);
});

test("a client that asks nobody gets nothing done", async () => {
  const { client, did } = await connect(null);

  expect(await client.callTool(WRITE)).toMatchObject({ isError: true });
  expect(did).toEqual([]);
});

test("whoever is connected hears when there is more or less to do, and only then", async () => {
  const { deed, client, rights, lists } = await connect("accept");

  deed.refresh();
  rights.canWrite = false;
  deed.refresh();

  await vi.waitFor(() => {
    expect(lists).toEqual([["notes_count"]]);
  });

  rights.canWrite = true;
  await client.close();
  deed.refresh();
  expect(lists).toHaveLength(1);
});

test("whatever changes before anybody is connected is no mistake", async () => {
  const rights = { canWrite: true };

  const deed = new Deed({
    actions: {
      a: {
        b: action({
          describe: "Does one thing",
          kind: "read",
          can: () => rights.canWrite || "Not today",
          run: () => {},
        }),
      },
    },
  });

  const said: string[] = [];

  createServer(deed, {
    trust: "ask",
    log: (line) => {
      said.push(line);
    },
  });
  rights.canWrite = false;
  deed.refresh();

  await vi.waitFor(() => {
    expect(said).toEqual([
      "Nobody heard that the tools changed: Not connected",
    ]);
  });
});
