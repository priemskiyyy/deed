/** Whom one action wants to know. `unknown` when it does not ask. */
export type WhoIn<One> = One extends { can?: (who: infer Who) => unknown }
  ? Who
  : unknown;
