import { statSync } from "node:fs";

/** Whether there is a file, and no folder of that name. */
export const isFile = (file: string | URL) =>
  statSync(file, { throwIfNoEntry: false })?.isFile() === true;
