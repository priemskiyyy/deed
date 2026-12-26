import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import type { VersionNegotiationMode } from "@modelcontextprotocol/client";
import {
  createMcpHandler,
  inputRequired,
  inputResponse,
  Server,
} from "@modelcontextprotocol/server";
import { mcp } from "@priemskiyyy/deed/agents";
import type { AnyDeed } from "@priemskiyyy/deed/agents";
import type { Connect } from "src/Connect";

const createServer = (deed: AnyDeed) => {
  const { list, call } = mcp(deed);

  const server = new Server(
    { name: "notes", version: "1.0.0" },
    { capabilities: { tools: {} } },
  );

  server.setRequestHandler("tools/list", () => ({ tools: list() }));

  // The question goes back as an answer, and the client sends the same call again with the word of the person.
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

/** The second official SDK, over HTTP, with a server for each request. `mode` is the protocol that the client speaks. */
export const connectSecond =
  (mode: VersionNegotiationMode): Connect =>
  async (deed, { answer } = {}) => {
    const handler = createMcpHandler(() => createServer(deed));

    const client = new Client(
      { name: "agent", version: "1.0.0" },
      {
        capabilities: answer === undefined ? {} : { elicitation: {} },
        versionNegotiation: { mode },
      },
    );

    if (answer !== undefined) {
      client.setRequestHandler("elicitation/create", async ({ params }) => ({
        action: await answer(params.message),
        content: {},
      }));
    }

    await client.connect(
      new StreamableHTTPClientTransport(new URL("http://notes.test/mcp"), {
        fetch: (url, init) => handler.fetch(new Request(url, init)),
      }),
    );

    return {
      list: () => client.listTools(),
      call: (name, input, options) =>
        client.callTool({ name, arguments: input }, options),
      stop: async () => {
        await client.close();
        await handler.close();
      },
    };
  };
