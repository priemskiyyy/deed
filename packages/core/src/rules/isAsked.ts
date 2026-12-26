import type { Kind } from "src/types/Kind";

type Asked = { kind: Kind | undefined; isWanted: boolean };

/** Whether a person says yes first. One rule for what runs and for what agents are told about it. */
export const isAsked = ({ kind = "change", isWanted }: Asked) =>
  kind === "final" || (isWanted && kind !== "read");
