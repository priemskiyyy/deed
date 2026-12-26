import type { ModelMessage } from "ai";

/** Whether a person said yes to this one call. It stands in the messages, and whatever is not there was not said. */
export const isApproved = (messages: ModelMessage[], call: string) => {
  const parts = messages.flatMap(({ content }) => {
    if (typeof content === "string") {
      return [];
    }

    return [...content];
  });

  const asked = parts.flatMap((part) => {
    if (part.type !== "tool-approval-request" || part.toolCallId !== call) {
      return [];
    }

    return [part.approvalId];
  });

  return parts.some(
    (part) =>
      part.type === "tool-approval-response" &&
      part.approved &&
      asked.includes(part.approvalId),
  );
};
