import { readFileSync } from "node:fs";

const read: (text: string) => { version: string } = JSON.parse;

/** The version of this package, whose `src` and `dist` lie in the same place. */
export const readVersion = () =>
  read(readFileSync(new URL("../../package.json", import.meta.url), "utf8"))
    .version;
