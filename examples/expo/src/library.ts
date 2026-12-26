export type Note = { id: string; title: string };

let notes: Note[] = [
  { id: "1", title: "Milk" },
  { id: "2", title: "The trip" },
];

let next = 3;

const listeners = new Set<() => void>();

const change = (now: Note[]) => {
  notes = now;

  for (const listener of listeners) {
    listener();
  }
};

/** The notes on this phone. A real app reads them from a database. */
export const library = {
  subscribe: (listener: () => void) => {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  },
  list: () => notes,
  has: (id: string) => notes.some((note) => note.id === id),
  add: (title: string) => {
    const id = `${next}`;

    next += 1;
    change([...notes, { id, title }]);

    return id;
  },
  remove: (id: string) => {
    change(notes.filter((note) => note.id !== id));
  },
};
