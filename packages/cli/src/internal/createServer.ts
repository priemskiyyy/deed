import {
  inputRequired,
  inputResponse,
  Server,
} from "@modelcontextprotocol/server";
import { mcp } from "@priemskiyyy/deed/agents";
import type { AnyDeed, Trust } from "@priemskiyyy/deed/agents";
import { readVersion } from "src/internal/readVersion";
import { toMessage } from "src/internal/toMessage";

type ServerOptions = {
  trust: Trust;
  /** What the agent does, for whoever watches. */
  log: (line: string) => void;
};

/** One client talks to it, and every one of them to the same app. */
export const createServer = (deed: AnyDeed, { trust, log }: ServerOptions) => {
  const { list, call } = mcp(deed, { trust });

  const server = new Server(
    { name: "deed", version: readVersion() },
    { capabilities: { tools: { listChanged: true } } },
  );

  const readNames = () =>
    list()
      .map(({ name }) => name)
      .join(" ");

  let names = readNames();

  const stop = deed.subscribe(() => {
    const now = readNames();

    if (now === names) {
      return;
    }

    names = now;
    server.sendToolListChanged().catch((error: unknown) => {
      log(`Nobody heard that the tools changed: ${toMessage(error)}`);
    });
  });

  server.onclose = stop;
  server.setRequestHandler("tools/list", () => ({ tools: list() }));

  server.setRequestHandler("tools/call", async ({ params }, { mcpReq }) => {
    const { name, arguments: input } = params;
    const questions: string[] = [];

    const answer = await call(name, input, {
      signal: mcpReq.signal,
      confirm: ({ title, input: about }) => {
        const said = inputResponse(mcpReq.inputResponses, "yes");

        if (said.kind === "missing") {
          questions.push(`${title}: ${JSON.stringify(about)}`);
        }

        return said.kind === "elicit" && said.action === "accept";
      },
    });

    const [message] = questions;

    if (message === undefined) {
      log(`${name}: ${answer.structuredContent.status}`);

      return answer;
    }

    log(`${name}: asks a person`);

    // The client asks, and sends the same call again with the word of the person.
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
