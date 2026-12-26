import type { Pass } from "src/types/Pass";
import type { Seat } from "src/types/Seat";
import { isSameObject } from "src/utils/isSameObject";
import { isUnclear } from "src/utils/isUnclear";
import { rewrite } from "src/utils/rewrite";
import { tree } from "src/utils/tree";

type Listening = {
  deed: {
    refresh: () => void;
    subscribe: (listener: () => void) => () => void;
  };
  /** Hands the Deed what it hears. That stays the same object, and says something else. */
  join: (heard: object) => () => void;
};

/** What was new at the same time: each name, with whoever brought it. */
type Turn = { heard: object; news: Map<string, Set<Seat>> };

type Said = { seat: Seat; word: unknown };

const listNames = (words: object) => {
  const all: [string, unknown][] = Object.entries(words);

  return all.flatMap(([name, word]) => {
    if (word === null || word === undefined) {
      return [];
    }

    return [name];
  });
};

/** What a component says to a Deed now, and who has heard of it. */
let speech: { deed: object; told: Set<object> } | null = null;

/**
 * Components that say something about one thing, such as what is selected. Of two that say something about the same field, the one further down in the tree is heard.
 *
 * The last one wins in a Deed. So whatever is new comes after everything that code has said before, and what was there already does not come again with it.
 */
export class Line {
  #said = new Map<Seat, object>();
  /** Each with what takes it out of the Deed. */
  #turns = new Map<Turn, () => void>();
  /** The last one, for as long as nobody else has said anything after it. Two that stand next to each other in a Deed are as good as one. */
  #open: { turn: Turn; stop: () => void } | null = null;
  #listening: Listening;

  constructor(listening: Listening) {
    this.#listening = listening;
  }

  say(seat: Seat, words: object) {
    const before = this.#listNames(seat);
    const names = listNames(words);
    const fresh = names.filter((name) => !before.includes(name));

    this.#said.set(seat, words);
    this.#forget(
      seat,
      before.filter((name) => !names.includes(name)),
    );
    this.#hear(fresh.length === 0 ? null : this.#announce(seat, fresh));

    const isUnclear = () => this.#isUnclear(seat);

    if (isUnclear()) {
      tree.renew(seat, isUnclear);
    }
  }

  leave(seat: Seat) {
    this.#forget(seat, this.#listNames(seat));
    this.#said.delete(seat);
    this.#hear(null);
  }

  #listNames(seat: Seat) {
    return listNames(this.#said.get(seat) ?? {});
  }

  #isUnclear(seat: Seat) {
    const names = this.#listNames(seat);

    return Array.from(this.#said).some(
      ([other, words]) =>
        isUnclear(seat, other) &&
        listNames(words).some((name) => names.includes(name)),
    );
  }

  /** The turn in which these names are new. */
  #announce(seat: Seat, names: string[]) {
    const turn: Turn = this.#open?.turn ?? { heard: {}, news: new Map() };

    for (const name of names) {
      turn.news.set(name, new Set([...(turn.news.get(name) ?? []), seat]));
    }

    return turn;
  }

  /** It says nothing about these any more. */
  #forget(seat: Seat, names: string[]) {
    for (const { news } of this.#turns.keys()) {
      for (const name of names) {
        const all = news.get(name);

        all?.delete(seat);

        if (all?.size === 0) {
          news.delete(name);
        }
      }
    }
  }

  #hear(latest: Turn | null) {
    const turns = new Set([
      ...this.#turns.keys(),
      ...(latest === null ? [] : [latest]),
    ]);

    const hasChanged = this.#rewrite(Array.from(turns));

    // The Deed itself tells everybody about these two.
    const hasJoined = this.#join(latest);
    const hasLeft = this.#clear();

    if (hasChanged && !hasJoined && !hasLeft) {
      this.#speak(this.#listening.deed.refresh);
    }
  }

  #join(turn: Turn | null) {
    if (turn === null || this.#turns.has(turn)) {
      return false;
    }

    // Before it joins, because code may answer at once, and then that comes after it.
    this.#open = { turn, stop: this.#listen() };
    this.#turns.set(
      turn,
      this.#speak(() => this.#listening.join(turn.heard)),
    );

    return true;
  }

  #speak<Answer>(say: () => Answer) {
    speech = { deed: this.#listening.deed, told: new Set() };

    try {
      return say();
    } finally {
      speech = null;
    }
  }

  #listen() {
    return this.#listening.deed.subscribe(() => {
      // A Deed tells it once when a component says something. Whatever comes on top of that is code that answers.
      if (
        speech?.deed === this.#listening.deed &&
        !speech.told.has(this.#listening)
      ) {
        speech.told.add(this.#listening);

        return;
      }

      this.#close();
    });
  }

  #close() {
    this.#open?.stop();
    this.#open = null;
  }

  /** Whoever says nothing any more leaves. */
  #clear() {
    const empty = Array.from(this.#turns).filter(
      ([{ heard }]) => Object.keys(heard).length === 0,
    );

    for (const [turn, leave] of empty) {
      this.#turns.delete(turn);

      if (turn === this.#open?.turn) {
        this.#close();
      }

      this.#speak(leave);
    }

    return empty.length > 0;
  }

  /** The word of whoever stands last of those that say this name. Of those that nobody can compare, it is the one that came last. */
  #readLast(name: string) {
    const last = new Map<Pass, Said>();

    for (const [seat, words] of this.#said) {
      const word: unknown = Reflect.get(words, name);
      const { pass, position } = seat.place;
      const before = last.get(pass)?.seat.place.position ?? 0;

      if (word !== null && word !== undefined && position > before) {
        last.set(pass, { seat, word });
      }
    }

    const [latest] = Array.from(last.values()).sort(
      (one, other) => other.seat.first - one.seat.first,
    );

    return latest?.word;
  }

  /** Whether any of them says something else now. */
  #rewrite(turns: Turn[]) {
    const names = new Set(turns.flatMap(({ news }) => Array.from(news.keys())));

    const words = new Map(
      Array.from(names, (name) => [name, this.#readLast(name)]),
    );

    const changed = turns.filter(({ news, heard }) => {
      const next = Object.fromEntries(
        Array.from(news.keys(), (name) => [name, words.get(name)]),
      );

      if (isSameObject(heard, next)) {
        return false;
      }

      rewrite(heard, next);

      return true;
    });

    return changed.length > 0;
  }
}
