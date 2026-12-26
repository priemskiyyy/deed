import type { webmcp } from "@priemskiyyy/deed/agents";
import type { createApp } from "src/createApp";
import type { seen } from "src/seen";

type Agents = Pick<ReturnType<typeof webmcp>, "dispose">;

/** A tool, as a browser gives it to an agent. */
type Shown = {
  name: string;
  annotations: { readOnlyHint: boolean; untrustedContentHint: boolean };
};

declare global {
  interface Window {
    app: ReturnType<typeof createApp>;
    agents: Agents;
    seen: typeof seen;
    /** Whatever a person would do with parts of the page that are not there. */
    turn: {
      select: (note: string) => void;
      open: (notes: string[]) => void;
      show: (has: { find: boolean; question: boolean }) => void;
    };
  }

  interface Document {
    /** The side of an agent, which only Chrome has, and only behind a flag. */
    modelContext: EventTarget & {
      getTools: () => Promise<Shown[]>;
      executeTool: (
        tool: Shown,
        input: object,
        options: { signal: AbortSignal },
      ) => Promise<string>;
    };
  }
}
