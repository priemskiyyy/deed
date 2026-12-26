import type { PropsWithChildren } from "react";
import type { RegisteredDeed } from "src/types/RegisteredDeed";

/**
 * The Deed to publish: the one of the app, the one of a test, or on a server the one of this request.
 *
 * @example
 * ```tsx
 * const props: DeedProviderProps = { deed: deed.for(user) };
 * ```
 */
export type DeedProviderProps = PropsWithChildren<{ deed: RegisteredDeed }>;
