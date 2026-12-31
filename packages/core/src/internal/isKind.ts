type Kinds = {
  Date: Date;
  Map: Map<unknown, unknown>;
  Set: Set<unknown>;
};

/** Also one of another realm, such as `structuredClone` gives in a test with Jest. That is no `instanceof` ours. */
export const isKind = <Name extends keyof Kinds>(
  value: object,
  name: Name,
): value is Kinds[Name] =>
  Object.prototype.toString.call(value) === `[object ${name}]`;
