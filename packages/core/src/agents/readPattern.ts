const compile = (pattern: string, flags: string) => {
  try {
    return new RegExp(pattern, flags);
  } catch {
    return null;
  }
};

/** The expression of a `pattern` in a JSON Schema, which comes without its flags. What does not fit into Unicode, such as `\_`, is older than it. `null` when nobody can read it. */
export const readPattern = (pattern: string) =>
  compile(pattern, "u") ?? compile(pattern, "v") ?? compile(pattern, "");
