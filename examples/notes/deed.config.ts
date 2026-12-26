import { config } from "@priemskiyyy/deed-cli";
import { createApp } from "src/createApp";

export default config({
  create: createApp,
  inputs: {
    "notes.archive": [{ note: "1" }, { note: "2" }],
    "notes.remove": [{ note: "1" }, { note: "3" }],
    "theme.set": [{ theme: "dark" }, { theme: "light" }],
  },
  moves: {
    "another tab deletes a note": ({ notes }) => {
      notes.remove("2");
    },
  },
  // Whoever takes something back may come too late.
  mayFail: (error) => `${error}`.startsWith("Error: There is no note"),
  laws: {
    "every note is somewhere, once": ({ notes }) =>
      notes.inbox.size + notes.archive.size + new Set(notes.removed).size === 3,
  },
});
