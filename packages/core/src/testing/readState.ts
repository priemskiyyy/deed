import { fingerprint } from "src/rules/fingerprint";
import type { AnyApp } from "src/types/testing/AnyApp";

/** Everything that an app says about itself, as a text that can be compared. */
export const readState = ({ state }: AnyApp) =>
  fingerprint(state(), { isDeep: true });
