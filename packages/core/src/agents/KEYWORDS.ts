/** How the keywords of a JSON Schema hold what they hold. Any other is read as a schema, a list of them, or something plain. */
export const KEYWORDS = {
  /** Values, and no schemas. */
  values: ["const", "default", "enum", "examples"],
  /** Schemas under any name, and that may be `enum` too. */
  named: ["$defs", "patternProperties", "properties"],
};
