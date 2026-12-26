/** The `deed.lock.json` beside the config. */
export type Lock = {
  /** `null` where there is none. */
  read: () => string | null;
  write: (text: string) => void;
};
