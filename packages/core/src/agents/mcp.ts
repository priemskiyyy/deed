import { tellAnswer } from "src/agents/tellAnswer";
import { tools } from "src/agents/tools";
import type { Call } from "src/types/agents/Call";
import type { ObjectSchema } from "src/types/agents/ObjectSchema";
import type { Said } from "src/types/agents/Said";
import type { Trust } from "src/types/agents/Trust";
import type { AnyDeed } from "src/types/AnyDeed";

type Listed = {
  name: string;
  title?: string;
  description: string;
  inputSchema: ObjectSchema;
  outputSchema?: ObjectSchema;
  annotations: { readOnlyHint: boolean; destructiveHint: boolean };
};

/**
 * One request of an MCP server, for the person who sent it. It has the two answers that the protocol wants, and the server stays yours.
 *
 * @example
 * ```ts
 * const { list, call } = mcp(deed.for(user));
 *
 * server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: list() }));
 * server.setRequestHandler(CallToolRequestSchema, ({ params }, { signal }) =>
 *   call(params.name, params.arguments, { signal }),
 * );
 * ```
 */
export const mcp = (
  deed: AnyDeed,
  { trust = "ask" }: { trust?: Trust } = {},
) => {
  const create = () => tools(deed, { trust, from: "mcp" });

  return {
    list: () =>
      create().map(
        ({
          name,
          title,
          description,
          inputSchema,
          outputSchema,
          kind,
        }): Listed => ({
          name,
          ...(title !== undefined && { title }),
          description,
          inputSchema,
          ...(outputSchema !== undefined && {
            outputSchema: tellAnswer(outputSchema),
          }),
          annotations: {
            readOnlyHint: kind === "read",
            destructiveHint: kind === "final",
          },
        }),
      ),
    call: async (name: string, input?: unknown, options?: Call) => {
      const tool = create().find((one) => one.name === name);

      const answer: Said =
        tool === undefined
          ? { status: "unknown" }
          : await tool.run(input, options);

      const text: { type: "text"; text: string } = {
        type: "text",
        text: JSON.stringify(answer),
      };

      return {
        isError: answer.status !== "done",
        content: [text],
        structuredContent: answer,
      };
    },
  };
};
