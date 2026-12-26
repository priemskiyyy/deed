/** Everything that may stand behind two dashes and is not for every command. */
export type Flags = {
  check: boolean | undefined;
  lives: string | undefined;
  seed: string | undefined;
  steps: string | undefined;
  trust: string | undefined;
};
