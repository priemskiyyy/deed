/** The schemas in a keyword that holds a list of them, such as `anyOf`. */
export const readParts = (keyword: unknown): unknown[] => {
  if (Array.isArray(keyword)) {
    return keyword;
  }

  return [];
};
