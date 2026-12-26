/** What Deed notes in its own copy of a schema, because JSON Schema has no words for it. No agent reads that copy. */
export const NOTE = {
  /** The number of the schema that a part was written from. */
  source: "deed:source",
  /** The library has no word for this. What the app has written about it itself counts. */
  untold: "deed:untold",
  /** The expressions of a text, with their flags. They tell two parts apart. */
  expressions: "deed:expressions",
  /** A record that lets other names through, and says nothing about them. */
  loose: "deed:loose",
  /** An object that takes no other field, also where somebody beside it names one. */
  closed: "deed:closed",
  /** Records that stand beside the fields that have a name. */
  records: "deed:records",
};
