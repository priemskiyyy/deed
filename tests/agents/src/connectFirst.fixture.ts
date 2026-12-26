import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema,
  ElicitRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { mcp } from "@priemskiyyy/deed/agents";
import type { Connect } from "src/Connect";

/** The first official SDK: `@modelcontextprotocol/sdk`. */
export const connectFirst: Connect = async (deed, { answer } = {}) => {
  const { list, call } = mcp(deed);

  const server = new Server(
    { name: "notes", version: "1.0.0" },
    { capabilities: { tools: {} } },
  );

  server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: list() }));

  server.setRequestHandler(
    CallToolRequestSchema,
    ({ params }, { signal, requestId }) =>
      call(params.name, params.arguments, {
        signal,
        confirm: async ({ title, input }) => {
          const { action } = await server.elicitInput(
            {
              message: `${title}: ${JSON.stringify(input)}`,
              requestedSchema: { type: "object", properties: {} },
            },
            { signal, relatedRequestId: requestId },
          );

          return action === "accept";
        },
      }),
  );

  const client = new Client(
    { name: "agent", version: "1.0.0" },
    { capabilities: answer === undefined ? {} : { elicitation: {} } },
  );

  if (answer !== undefined) {
    client.setRequestHandler(ElicitRequestSchema, async ({ params }) => ({
      action: await answer(params.message),
      content: {},
    }));
  }

  const [near, far] = InMemoryTransport.createLinkedPair();

  await server.connect(far);
  await client.connect(near);

  return {
    list: () => client.listTools(),
    call: (name, input, options) =>
      client.callTool({ name, arguments: input }, undefined, options),
    stop: () => client.close(),
  };
};
