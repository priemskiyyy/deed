// All that Deed may expect of the place where it runs. A browser, a phone and a server have these. `tsconfig.bare.json` compiles it with them and with nothing else.

declare const setTimeout: (run: () => void, length: number) => unknown;

type AbortSignal = {
  aborted: boolean;
  addEventListener: (type: "abort", listener: () => void) => void;
  removeEventListener: (type: "abort", listener: () => void) => void;
};

declare class AbortController {
  signal: AbortSignal;
  abort: () => void;
}

declare class URL {
  constructor(address: string);
  href: string;
}
