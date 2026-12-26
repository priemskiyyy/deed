import type { Clock } from "src/types/Clock";
import type { Pass } from "src/types/Pass";
import type { Place } from "src/types/Place";
import type { Seat } from "src/types/Seat";

/** How often somebody may go away when it is asked, before nobody is asked for it any more. */
const PATIENCE = 3;

/** How many rounds pass before anybody is asked. Whoever copies what is selected into a state needs one for each copy, and one to go away, so this is enough for two copies. */
const ROUNDS = 3;

const createPass = (): Pass => ({ renewal: null });

/** Gives every component its place in the tree. React does not tell it, but it renders a parent before what is in it, and one after the other. */
export class Places {
  /** How often everybody was asked for a new place. */
  renewals = 0;
  #listeners = new Map<Seat, () => void>();
  #clocks = new Set<Clock>();
  /** How often every provider had to render, without what is in it. Whatever React has to do at that moment is done with it. */
  #rounds = 0;
  /** The round after which nobody waits any longer. */
  #last = 0;
  /** Those that have not rendered yet in this round. */
  #waiting = new Set<Clock>();
  /** Who wants to know who stands where. For as long as there is somebody, a round is under way. */
  #doubts = new Map<() => boolean, Seat>();
  /** Whoever has come since the last render. */
  #came: Seat[] = [];
  #pass = createPass();
  #position = 0;

  /** For whoever renders now. */
  take(renewal: number): Place {
    this.#came = [];
    this.#position += 1;

    return { pass: this.#pass, position: this.#position, renewal };
  }

  /** What was rendered is on the screen. Whoever comes later may stand before it, and the numbers do not tell. */
  sit(seat: Seat, place: Place) {
    // Whoever had to wait for something was away, and the others have their places already.
    if (seat.isAsked && this.#listeners.has(seat)) {
      place.pass.renewal = place.renewal;
      seat.misses = 0;
    }

    seat.place = place;
    seat.isAsked = false;
    this.#pass = createPass();
  }

  /** Asks everybody for a new place after a few rounds, unless it is clear by then. Whoever goes away for something else is gone before that, and does not count as gone for having been asked. */
  renew(seat: Seat, isUnclear: () => boolean) {
    if (this.#doubts.size === 0) {
      this.#last = this.#rounds + ROUNDS;
      this.#begin();
    }

    this.#doubts.set(isUnclear, seat);
  }

  /** For as long as the provider is on the screen, and not hidden. */
  start(clock: Clock) {
    this.#clocks.add(clock);

    // The effects below it run first, and may have begun a round.
    if (this.#doubts.size > 0) {
      this.#waiting.add(clock);
      clock(this.#rounds);
    }

    return () => {
      this.#clocks.delete(clock);
      this.finish(this.#rounds, clock);
    };
  }

  /** The last one asks, because each root renders by itself. */
  finish(round: number, clock: Clock) {
    if (round !== this.#rounds) {
      return;
    }

    this.#waiting.delete(clock);

    if (this.#waiting.size > 0) {
      return;
    }

    // Whoever would go away again, and load again, for ever, counts as one that has answered.
    for (const { misses, place } of this.#doubts.values()) {
      if (misses >= PATIENCE) {
        place.pass.renewal = this.renewals;
      }
    }

    const isUnclear = Array.from(this.#doubts.keys()).some((isTrue) =>
      isTrue(),
    );

    if (isUnclear && this.#rounds < this.#last) {
      this.#begin();

      return;
    }

    this.#doubts.clear();

    if (isUnclear) {
      this.#ask();
    }
  }

  /** For as long as the component is on the screen, and not hidden. */
  listen(seat: Seat, listener: () => void) {
    this.#listeners.set(seat, listener);
    this.#came.push(seat);

    return () => {
      this.#listeners.delete(seat);
      seat.leftAfter = this.#position;

      if (seat.isAsked) {
        seat.misses += 1;
      }
    };
  }

  /** It is gone for good. Whoever came in the same moment may be the same with a new key, and takes over the misses. */
  forget({ misses, leftAfter }: Seat) {
    // It was there until now. An `Activity` that hides it runs this as well, and so does `StrictMode`.
    if (leftAfter === this.#position) {
      return;
    }

    for (const seat of this.#came) {
      seat.misses = Math.max(seat.misses, misses);
    }
  }

  #begin() {
    this.#rounds += 1;
    this.#waiting = new Set(this.#clocks);

    for (const clock of this.#clocks) {
      clock(this.#rounds);
    }
  }

  /** Everybody renders once more, all in one pass, and takes a new place. */
  #ask() {
    this.renewals += 1;

    for (const [one, listener] of Array.from(this.#listeners)) {
      one.isAsked = true;
      listener();
    }
  }
}
