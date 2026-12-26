/** What a library may have done to a value that came out of a part: nothing at all, something with what is in it, put its own value in its place, or anything. */
export type Change = "none" | "inside" | "filled" | "any";
