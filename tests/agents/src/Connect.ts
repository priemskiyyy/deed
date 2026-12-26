import type { AnyDeed } from "@priemskiyyy/deed/agents";

type Listed = {
  name: string;
  title?: string | undefined;
  annotations?:
    | {
        readOnlyHint?: boolean | undefined;
        destructiveHint?: boolean | undefined;
      }
    | undefined;
};

type Person = {
  /** What a person says to a question. Without it the client cannot ask anybody. */
  answer?: (
    message: string,
  ) => "accept" | "decline" | "cancel" | Promise<never>;
};

/** A real client that is connected to a real server, whatever the SDK. */
export type Connect = (
  deed: AnyDeed,
  person?: Person,
) => Promise<{
  list: () => Promise<{ tools: Listed[] }>;
  call: (
    name: string,
    input: { [name: string]: unknown },
    options?: { signal: AbortSignal },
  ) => Promise<object>;
  stop: () => Promise<void>;
}>;
