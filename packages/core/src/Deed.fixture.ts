import { action } from "src/action";
import { Deed } from "src/Deed";
import type { Confirm } from "src/types/Confirm";
import { z } from "zod";

export type User = { id: string; isOwner: boolean };
type Note = { id: string; isArchived: boolean; isDouble: boolean };

const THEMES: ("light" | "dark" | "system")[] = ["light", "dark", "system"];
const ADA: User = { id: "ada", isOwner: true };

/** Lets everything that waits for nothing go on. */
export const sleep = (time = 0) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, time);
  });

/** An app with notes in it, and a list of everything that really happened. */
export const createNotes = (
  more: {
    user?: User;
    watch?: { subscribe: (listener: () => void) => () => void }[];
    confirm?: Confirm;
  } = {},
) => {
  const { user = ADA, ...options } = more;

  const notes = new Map<string, Note>(
    ["1", "2", "3"].map((id) => [
      id,
      { id, isArchived: false, isDouble: id === "3" },
    ]),
  );

  const errors: string[] = [];
  const events: string[] = [];
  const did: string[] = [];
  const now = { user, theme: "light", slow: 0, isDown: false };

  const change = async (name: string, work: () => void) => {
    await sleep(now.slow);

    if (now.isDown) {
      throw new Error("offline");
    }

    did.push(name);
    work();
  };

  const mark = (id: string, { isArchived }: { isArchived: boolean }) => {
    const note = notes.get(id);

    if (note !== undefined) {
      notes.set(id, { ...note, isArchived });
    }
  };

  const input = z.object({ note: z.string().describe("The id of a note") });

  const deed = new Deed({
    who: () => now.user,
    onError: (error) => {
      errors.push(String(error));
    },
    onEvent: ({ action, from, outcome }) => {
      events.push(`${action} ${from} ${outcome.status}`);
    },
    ...options,
    actions: {
      notes: {
        list: action({
          describe: "Lists all notes that are there",
          kind: "read",
          isUntrusted: true,
          output: z.object({ notes: z.array(z.object({ id: z.string() })) }),
          run: () => ({ notes: Array.from(notes.values()) }),
        }),
        archive: action({
          title: () => "Archive",
          keys: "E",
          describe: "Archives one note",
          kind: "change",
          input,
          can: (who: User) => who.isOwner || "Only the owner",
          when: ({ note }) =>
            notes.get(note)?.isArchived !== true || "It is archived",
          run: async ({ note }, { who }) => {
            await change(`archive ${note} ${who.id}`, () => {
              mark(note, { isArchived: true });
            });
          },
          undo: async ({ note }) => {
            await change(`back ${note}`, () => {
              mark(note, { isArchived: false });
            });
          },
        }),
        merge: action({
          title: () => "Merge",
          keys: "3",
          input,
          when: ({ note }) =>
            notes.get(note)?.isDouble === true || "It is no double",
          run: async ({ note }) => {
            await change(`merge ${note}`, () => notes.delete(note));
          },
        }),
        remove: action({
          title: () => "Delete for good",
          describe: "Deletes one note for good",
          kind: "final",
          input,
          run: async ({ note }) => {
            await change(`delete ${note}`, () => notes.delete(note));
          },
        }),
        find: action({ title: () => "Find", keys: "/" }),
      },
      theme: {
        set: action({
          title: () => "Theme",
          keywords: () => ["colour"],
          input: z.object({ theme: z.enum(["light", "dark", "system"]) }),
          choices: () =>
            THEMES.flatMap((theme) => {
              if (theme === now.theme) {
                return [];
              }

              return [{ id: theme, title: `Use ${theme}`, input: { theme } }];
            }),
          run: ({ theme }) => {
            now.theme = theme;
          },
        }),
      },
    },
  });

  return {
    deed,
    notes,
    now,
    did,
    errors,
    events,
    state: () => ({ notes: Array.from(notes.values()), theme: now.theme }),
  };
};
