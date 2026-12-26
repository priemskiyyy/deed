import type { AnyAction } from "src/types/AnyAction";
import type { Handle } from "src/types/Handle";

/** A handle, whatever its action needs. */
export type AnyHandle = Handle<AnyAction>;
