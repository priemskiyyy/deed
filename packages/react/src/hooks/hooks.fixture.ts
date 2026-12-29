import { action, Deed } from "@priemskiyyy/deed";
import type { Decision } from "@priemskiyyy/deed";
import { z } from "zod";

export type User = { id: string; isOwner: boolean };

const note = z.object({ note: z.string() });

/** Everybody who wants to hear that something changed. */
const createSignal = () => {
  const listeners = new Set<() => void>();

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    tell: () => {
      for (const listener of listeners) {
        listener();
      }
    },
    countListeners: () => listeners.size,
  };
};

/** An app with notes, and whatever tests want to turn in it. */
export const createNotes = () => {
  const { subscribe, tell, countListeners } = createSignal();
  const user: User = { id: "ada", isOwner: true };

  const now: { user: User; language: string; decision: Decision | null } = {
    user,
    language: "en",
    decision: null,
  };

  const archived = new Set<string>();
  const did: string[] = [];
  const errors: string[] = [];

  let finish = () => {};

  const translate = (text: string) => {
    if (now.language === "en") {
      return text;
    }

    return `${now.language}: ${text}`;
  };

  const deed = new Deed({
    who: () => now.user,
    watch: [{ subscribe }],
    onError: (error) => {
      errors.push(String(error));
    },
    explain: () => "One moment",
    actions: {
      notes: {
        archive: action({
          title: () => translate("Archive"),
          icon: "box",
          keys: "E",
          describe: "Archives one note",
          kind: "change",
          input: note,
          when: ({ note }) => !archived.has(note) || "It is archived",
          run: async ({ note }, { from }) => {
            did.push(`archive ${note} from ${from}`);
            await new Promise<void>((resolve) => {
              finish = resolve;
            });
            archived.add(note);
          },
          undo: ({ note }) => {
            did.push(`back ${note}`);
            archived.delete(note);
          },
        }),
        remove: action({
          title: () => "Delete",
          kind: "final",
          input: note,
          can: (who: User) => now.decision ?? (who.isOwner || "Only the owner"),
          run: ({ note }) => {
            did.push(`delete ${note}`);
          },
        }),
        merge: action({
          title: () => "Merge",
          input: z.object({ notes: z.array(z.string()) }),
          run: ({ notes }) => {
            did.push(`merge ${notes.join(" ")}`);
          },
        }),
        find: action({ title: () => "Find", keys: "/" }),
        open: action({ title: () => "Open", input: note }),
        attach: action({
          title: () => "Attach",
          input: z.object({ file: z.instanceof(File), day: z.date() }),
          run: ({ file }) => {
            did.push(`attach ${file.name}`);
          },
        }),
      },
    },
  });

  return {
    deed,
    now,
    did,
    errors,
    archived,
    tell,
    countListeners,
    finish: () => {
      finish();
    },
  };
};

// The app of all tests and contracts of this package. There is one Register for a whole program.
declare module "src/types/Register" {
  interface Register {
    deed: ReturnType<typeof createNotes>["deed"];
  }
}
