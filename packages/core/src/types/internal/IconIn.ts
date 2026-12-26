/** The kind of icon that one action has. */
export type IconIn<One> = One extends { icon?: infer Icon }
  ? Exclude<Icon, undefined>
  : never;
