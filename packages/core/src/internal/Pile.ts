/** Things that come and go. The newest is the last one. */
export class Pile<Item> {
  // Each in a box of its own, so that one that came twice also leaves twice.
  #boxes = new Set<{ item: Item }>();

  add(item: Item) {
    const box = { item };

    this.#boxes.add(box);

    return () => this.#boxes.delete(box);
  }

  list() {
    return Array.from(this.#boxes, ({ item }) => item);
  }

  /** Whoever leaves meanwhile is left out, and whoever comes has to wait for the next time. */
  visit(use: (item: Item) => void) {
    for (const box of Array.from(this.#boxes)) {
      if (this.#boxes.has(box)) {
        use(box.item);
      }
    }
  }

  get size() {
    return this.#boxes.size;
  }
}
