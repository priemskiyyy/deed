import { action, Deed } from "@priemskiyyy/deed";
import { createNotes } from "src/createNotes";
import { z } from "zod";

type User = { id: string; isOwner: boolean };

const THEMES: ("light" | "dark")[] = ["light", "dark"];

const input = z.object({
  note: z.string().describe("The id of a note, from notes_list"),
});

/** A new app each time, for tests, for the `deed` command and for an agent that tries it. */
export const createApp = () => {
  const notes = createNotes();
  const settings = { theme: "light" };

  const deed = new Deed({
    who: (): User => ({ id: "ada", isOwner: true }),
    actions: {
      notes: {
        list: action({
          describe: "Lists all notes that are not archived",
          kind: "read",
          isUntrusted: true,
          output: z.object({
            notes: z.array(z.object({ id: z.string(), title: z.string() })),
          }),
          run: () => ({ notes: Array.from(notes.inbox.values()) }),
        }),
        archive: action({
          title: () => "Archive",
          keys: "E",
          describe: "Archives one note. It can be brought back.",
          kind: "change",
          input,
          when: ({ note }) =>
            notes.inbox.has(note) || "There is no such note in the inbox",
          run: ({ note }) => {
            notes.put(note);
          },
          undo: ({ note }) => {
            notes.restore(note);
          },
        }),
        remove: action({
          title: () => "Delete for good",
          describe: "Deletes one note for good",
          kind: "final",
          input,
          can: (user: User) => user.isOwner || "Only the owner can do this",
          when: ({ note }) =>
            notes.inbox.has(note) ||
            notes.archive.has(note) ||
            "There is no such note",
          run: ({ note }) => {
            notes.remove(note);
          },
        }),
      },
      theme: {
        set: action({
          title: () => "Theme",
          input: z.object({ theme: z.enum(["light", "dark"]) }),
          choices: () =>
            THEMES.flatMap((theme) => {
              if (theme === settings.theme) {
                return [];
              }

              return [{ id: theme, title: `Use ${theme}`, input: { theme } }];
            }),
          run: ({ theme }) => {
            settings.theme = theme;
          },
        }),
      },
    },
  });

  return {
    deed,
    notes,
    state: () => ({
      inbox: notes.inbox,
      archive: notes.archive,
      theme: settings.theme,
    }),
  };
};
