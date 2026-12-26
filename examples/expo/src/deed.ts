import { action, Deed } from "@priemskiyyy/deed";
import { library } from "src/library";
import { z } from "zod";

const input = z.object({ note: z.string().describe("The id of a note") });

const isThere = ({ note }: { note: string }) =>
  library.has(note) || "There is no such note";

/** Everything this app can do. Its buttons, its quick actions and its links read it from here. */
export const deed = new Deed({
  watch: [library],
  actions: {
    notes: {
      add: action({
        title: () => "New note",
        input: z.object({ title: z.string().default("New note") }),
        run: ({ title }) => library.add(title),
        undo: (_, id) => {
          library.remove(id);
        },
      }),
      // It changes nothing, so a link may do it without asking.
      open: action({
        title: () => "Open",
        kind: "read",
        input,
        when: isThere,
      }),
      remove: action({
        title: () => "Delete for good",
        describe: "Deletes one note for good",
        kind: "final",
        input,
        when: isThere,
        run: ({ note }) => {
          library.remove(note);
        },
      }),
    },
  },
});

declare module "@priemskiyyy/deed-react" {
  interface Register {
    deed: typeof deed;
  }
}
