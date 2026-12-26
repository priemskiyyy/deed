import { findModelContext } from "src/agents/findModelContext";
import { joinSignals } from "src/agents/joinSignals";
import { tellAnswer } from "src/agents/tellAnswer";
import { tools } from "src/agents/tools";
import { report } from "src/internal/report";
import type { ModelContext } from "src/types/agents/ModelContext";
import type { Said } from "src/types/agents/Said";
import type { Tool } from "src/types/agents/Tool";
import type { Trust } from "src/types/agents/Trust";
import type { AnyDeed } from "src/types/AnyDeed";

type WebmcpOptions = {
  trust?: Trust;
  /** Where the tools are put. By default what the browser has. */
  context?: ModelContext | undefined;
};

/**
 * Shows an app to the agents in the browser: https://webmachinelearning.github.io/webmcp. It fits into an effect. Where there is no WebMCP, nothing happens.
 *
 * @example
 * ```ts
 * const agents = webmcp(deed, { trust: "ask" });
 *
 * agents.start();
 * // What an agent still waits for is given up.
 * agents.dispose();
 * ```
 */
export const webmcp = (
  deed: AnyDeed,
  { trust = "ask", context = findModelContext() }: WebmcpOptions = {},
) => {
  const shown = new Map<string, AbortController>();
  let running: { stop: () => void; ending: AbortController } | null = null;
  let latest: object | null = null;

  const call = async (
    { name, run }: Tool,
    input: unknown,
    asked: AbortSignal | undefined,
  ): Promise<Said> => {
    if (!shown.has(name)) {
      return { status: "absent" };
    }

    const { signal, stop } = joinSignals([asked, running?.ending.signal]);
    const answer = await run(input, { signal });

    stop();

    return answer;
  };

  const show = ({ registerTool }: ModelContext, tool: Tool) => {
    const {
      name,
      title,
      description,
      inputSchema,
      outputSchema,
      kind,
      isUntrusted,
    } = tool;

    const ending = new AbortController();

    const fail = (error: unknown) => {
      // It may be tried again as soon as something changes.
      if (shown.get(name) === ending) {
        shown.delete(name);
      }

      report(deed.options, error);
    };

    shown.set(name, ending);

    try {
      const registered = registerTool.call(
        context,
        {
          name,
          ...(title !== undefined && { title }),
          description,
          inputSchema,
          ...(outputSchema !== undefined && {
            outputSchema: tellAnswer(outputSchema),
          }),
          annotations: {
            readOnlyHint: kind === "read",
            untrustedContentHint: isUntrusted,
          },
          execute: (input: unknown, options?: { signal?: AbortSignal }) =>
            call(tool, input, options?.signal),
        },
        { signal: ending.signal },
      );

      Promise.resolve(registered).catch(fail);
    } catch (error) {
      fail(error);
    }
  };

  /** Only what came or went is told to the browser. A click somewhere changes nothing. */
  const update = (context: ModelContext) => {
    const turn = {};

    latest = turn;

    const all = tools(deed, { trust, from: "webmcp" });

    // Whatever is asked for a title or a right may have ended it, or changed something, and then there is a newer list.
    if (latest !== turn) {
      return;
    }

    const names = new Set(all.map(({ name }) => name));

    for (const [name, ending] of shown) {
      if (!names.has(name)) {
        ending.abort();
        shown.delete(name);
      }
    }

    for (const tool of all) {
      // Showing one may have ended it as well.
      if (latest === turn && !shown.has(tool.name)) {
        show(context, tool);
      }
    }
  };

  return {
    /** Shows what this person may do, and follows whatever changes. */
    start: () => {
      if (running !== null || context === undefined) {
        return;
      }

      running = {
        stop: deed.subscribe(() => {
          update(context);
        }),
        ending: new AbortController(),
      };

      update(context);
    },
    /** Takes everything away, and gives up what an agent still waits for. */
    dispose: () => {
      running?.stop();
      running?.ending.abort();
      running = null;
      latest = null;

      for (const ending of shown.values()) {
        ending.abort();
      }

      shown.clear();
    },
  };
};
