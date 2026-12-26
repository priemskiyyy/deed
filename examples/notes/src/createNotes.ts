export type Note = { id: string; title: string; email: string };

const createNote = (id: string): Note => ({
  id,
  title: `Note ${id}`,
  email: "ada@notes.test",
});

/** Everything that the app remembers. In a real one this is a server, and here nothing costs money. */
export const createNotes = () => {
  const inbox = new Map(["1", "2", "3"].map((id) => [id, createNote(id)]));
  const archive = new Map<string, Note>();
  const removed: string[] = [];

  const move = (
    id: string,
    { from, to }: { from: Map<string, Note>; to: Map<string, Note> },
  ) => {
    const note = from.get(id);

    if (note === undefined) {
      throw new Error(`There is no note ${id}.`);
    }

    from.delete(id);
    to.set(id, note);
  };

  return {
    inbox,
    archive,
    removed,
    put: (id: string) => {
      move(id, { from: inbox, to: archive });
    },
    restore: (id: string) => {
      move(id, { from: archive, to: inbox });
    },
    remove: (id: string) => {
      inbox.delete(id);
      archive.delete(id);
      removed.push(id);
    },
  };
};
