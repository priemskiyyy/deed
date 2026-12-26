type FirstOf<Can> = Can extends (who: infer Who) => unknown ? Who : never;

/** Whom one action wants to know. `unknown` when it does not ask. */
export type WhoIn<One> = One extends { can?: infer Can } ? FirstOf<Can> : never;
