import { action, Deed } from "@priemskiyyy/deed";
import { createSignal } from "src/createSignal";
import { sleep } from "src/sleep";
import { z } from "zod";

type User = { isOwner: boolean };

const NOTES = ["n1", "n2", "n3"];

const WORDS = new Map([
  ["Archive", "Архівувати"],
  ["Delete", "Видалити"],
]);

const note = z.object({ note: z.string().describe("The id of a note") });

/** An app with three notes, and everything about it that a test may turn. */
export const createApp = () => {
  const { subscribe, tell } = createSignal();

  const world = {
    isOwner: true,
    language: "en",
    archived: new Set<string>(),
    gone: new Set<string>(),
    calls: 0,
    slow: 30,
  };

  const translate = (text: string) => {
    if (world.language === "en") {
      return text;
    }

    return WORDS.get(text) ?? text;
  };

  const deed = new Deed({
    who: (): User => ({ isOwner: world.isOwner }),
    watch: [{ subscribe }],
    actions: {
      notes: {
        list: action({
          describe: "Lists all notes that are there",
          kind: "read",
          isUntrusted: true,
          output: z.object({ notes: z.array(z.string()) }),
          run: () => ({
            notes: NOTES.filter((id) => !world.gone.has(id)),
            secret: "x",
          }),
        }),
        archive: action({
          title: () => translate("Archive"),
          keys: "E",
          describe: "Archives one note",
          kind: "change",
          input: note,
          when: ({ note }) => !world.archived.has(note) || "It is archived",
          run: async ({ note }) => {
            world.calls += 1;
            await sleep(world.slow);
            world.archived.add(note);
          },
          undo: ({ note }) => {
            world.archived.delete(note);
          },
        }),
        remove: action({
          title: () => translate("Delete"),
          describe: "Deletes one note for good",
          kind: "final",
          input: note,
          can: (who: User) => who.isOwner || "Only the owner",
          run: ({ note }) => {
            world.gone.add(note);
          },
        }),
        find: action({ title: () => "Find", keys: "/" }),
        open: action({ title: () => "Open", input: note }),
      },
    },
  });

  return { deed, world, tell };
};

declare module "@priemskiyyy/deed-react" {
  interface Register {
    deed: ReturnType<typeof createApp>["deed"];
  }
}
