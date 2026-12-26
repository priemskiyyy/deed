import { action, Deed } from "@priemskiyyy/deed";
import { z } from "zod";

export type User = { id: string; isOwner: boolean };

export const ADA: User = { id: "ada", isOwner: true };
export const BOB: User = { id: "bob", isOwner: false };

type Note = { id: string; title: string; isArchived: boolean; email: string };

/** One server for everybody. Each request makes a Deed of its own out of it, with `deed.for(user)`. */
export const createNotes = () => {
  const did: string[] = [];
  const errors: string[] = [];
  const events: string[] = [];
  const slow: { signal: AbortSignal | null } = { signal: null };

  const notes = new Map<string, Note>(
    ["1", "2"].map((id) => [
      id,
      { id, title: `Note ${id}`, isArchived: false, email: "ada@notes.test" },
    ]),
  );

  const input = z.object({
    note: z.string().describe("The id of a note, from notes_list"),
  });

  const isOwner = (user: User) => user.isOwner || "Only the owner can do this";

  const deed = new Deed({
    who: (): User => BOB,
    onError: (error) => {
      errors.push(String(error));
    },
    onEvent: ({ action, who, from, outcome }) => {
      events.push(`${who?.id} ${action} ${from} ${outcome.status}`);
    },
    actions: {
      notes: {
        list: action({
          describe: "Lists all notes",
          kind: "read",
          isUntrusted: true,
          output: z.object({
            notes: z.array(z.object({ id: z.string(), title: z.string() })),
          }),
          run: () => ({ notes: Array.from(notes.values()) }),
        }),
        archive: action({
          title: () => "Archive",
          describe: "Archives one note. It can be brought back.",
          kind: "change",
          input,
          can: isOwner,
          when: ({ note }) =>
            notes.get(note)?.isArchived !== true || "It is archived already",
          run: ({ note }, { who }) => {
            const found = notes.get(note);

            if (found === undefined) {
              throw new Error("secret: no such row in notes_table");
            }

            notes.set(note, { ...found, isArchived: true });
            did.push(`${who.id} archived ${note}`);
          },
        }),
        remove: action({
          title: () => "Delete for good",
          describe: "Deletes one note for good",
          kind: "final",
          input,
          can: isOwner,
          run: ({ note }, { who }) => {
            notes.delete(note);
            did.push(`${who.id} deleted ${note}`);
          },
        }),
        export: action({
          describe: "Writes all notes into one file. It takes a while.",
          kind: "read",
          output: z.object({ size: z.number() }),
          run: (_, { signal }) => {
            slow.signal = signal;

            return new Promise<{ size: number }>((_resolve, reject) => {
              signal.addEventListener("abort", () => {
                reject(new Error("given up"));
              });
            });
          },
        }),
      },
    },
  });

  return { deed, did, errors, events, slow };
};
