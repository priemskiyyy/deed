export const readNumber = (value: unknown, otherwise: number) => {
  if (typeof value === "number") {
    return value;
  }

  return otherwise;
};
