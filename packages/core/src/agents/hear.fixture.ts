import { action } from "src/action";
import { tools } from "src/agents/tools";
import { Deed } from "src/Deed";
import type { Schema } from "src/types/Schema";

/** What an agent hears of a result, and what `onError` hears. */
export const hear = async (output: Schema | undefined, result: unknown) => {
  const errors: string[] = [];

  const deed = new Deed({
    onError: (error) => errors.push(String(error)),
    actions: {
      a: {
        b: action({
          describe: "Reads one thing there",
          kind: "read",
          ...(output !== undefined && { output }),
          run: (): unknown => result,
        }),
      },
    },
  });

  return { said: await tools(deed)[0]?.run({}), errors };
};
