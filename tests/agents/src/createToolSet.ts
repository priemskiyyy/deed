import { tools } from "@priemskiyyy/deed/agents";
import type { AnyDeed } from "@priemskiyyy/deed/agents";
import { jsonSchema, tool } from "ai";
import type { ToolApprovalStatus, ToolSet } from "ai";
import { isApproved } from "src/isApproved";

/** The tools of a Deed for the AI SDK, which asks the person itself. */
export const createToolSet = (deed: AnyDeed) => {
  const all = tools(deed, { from: "chat" });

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
      all.flatMap(({ name, isAsked }) => {
        if (!isAsked) {
          return [];
        }

        return [[name, "user-approval"]];
      }),
    );

  return { tools: toolSet, toolApproval };
};
