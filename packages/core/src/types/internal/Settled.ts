/** Like `NoInfer`, which stays around a union so that nobody can take it apart. */
export type Settled<One> = [One][One extends unknown ? 0 : never];
