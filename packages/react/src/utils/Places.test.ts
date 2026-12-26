import type { Clock } from "src/types/Clock";
import type { Seat } from "src/types/Seat";
import { Places } from "src/utils/Places";
import { describe, expect, test, vi } from "vitest";

/** A provider that renders only when it is told to. */
const createProvider = (places: Places) => {
  const rounds: number[] = [];

  const clock: Clock = (round) => {
    rounds.push(round);
  };

  return {
    rounds,
    leave: places.start(clock),
    /** For the last round that it knows, unless it is given another. */
    render: (round = rounds.at(-1)) => {
      if (round !== undefined) {
        places.finish(round, clock);
      }
    },
  };
};

/** A component that has rendered, and a mock that counts how often it is asked. */
const createComponent = (places: Places) => {
  const place = places.take(places.renewals);

  const seat: Seat = {
    first: place.position,
    place,
    isAsked: false,
    misses: 0,
    leftAfter: 0,
  };

  const asked = vi.fn<() => void>();

  places.sit(seat, place);

  return {
    seat,
    asked,
    answer: () => {
      places.sit(seat, places.take(places.renewals));
    },
    appear: () => places.listen(seat, asked),
  };
};

const askEverybody = (places: Places, seat: Seat) => {
  const provider = createProvider(places);

  places.renew(seat, () => true);
  provider.render();
  provider.render();
  provider.render();
  provider.leave();
};

describe("nobody is asked before React has done what it had to do anyway", () => {
  test("every provider has rendered three times", () => {
    const places = new Places();
    const [page, dialog] = [createProvider(places), createProvider(places)];
    const { seat, asked, appear } = createComponent(places);

    appear();
    places.renew(seat, () => true);

    for (const count of [1, 2, 3]) {
      expect(page.rounds).toHaveLength(count);
      page.render();
      expect(page.rounds).toHaveLength(count);
      expect(asked).not.toHaveBeenCalled();
      dialog.render();
    }

    expect(page.rounds).toHaveLength(3);
    expect(asked).toHaveBeenCalledTimes(1);
  });

  test("a provider that is shown again has rendered for a round that is over", () => {
    const places = new Places();
    const provider = createProvider(places);

    places.renew(createComponent(places).seat, () => true);
    provider.render();
    provider.render(provider.rounds[0]);
    expect(provider.rounds).toHaveLength(2);
  });

  test("whoever comes in between is waited for, and whoever leaves is not", () => {
    const places = new Places();
    const page = createProvider(places);

    places.renew(createComponent(places).seat, () => true);

    const dialog = createProvider(places);

    page.render();
    expect(page.rounds).toHaveLength(1);
    dialog.leave();
    expect(page.rounds).toHaveLength(2);
  });

  test("it is enough when one of them still does not know", () => {
    const places = new Places();
    const provider = createProvider(places);
    const { seat, asked, appear } = createComponent(places);
    const doubts = { first: true, second: true };

    appear();
    places.renew(seat, () => doubts.first);
    places.renew(seat, () => doubts.second);
    doubts.first = false;
    provider.render();
    expect(provider.rounds).toHaveLength(2);

    doubts.second = false;
    provider.render();
    expect(provider.rounds).toHaveLength(2);
    expect(asked).not.toHaveBeenCalled();
  });
});

describe("who went away when it was asked", () => {
  test("only an answer is forgiven", () => {
    const places = new Places();
    const { seat, answer, appear } = createComponent(places);
    const hide = appear();

    askEverybody(places, seat);
    hide();
    expect(seat.misses).toBe(1);

    // It was away when it took this place, so that is no answer.
    answer();

    const hideAgain = appear();

    expect(seat.misses).toBe(1);
    hideAgain();
    expect(seat.misses).toBe(1);

    appear();
    askEverybody(places, seat);
    answer();
    expect(seat.misses).toBe(0);
  });

  test("whoever takes its place in the same moment has done it too", () => {
    const places = new Places();
    const [first, second] = [createComponent(places), createComponent(places)];
    const other = createComponent(places);

    other.appear();
    first.seat.misses = 1;
    second.seat.misses = 2;
    [first, second].forEach(({ appear }) => {
      appear()();
    });

    const next = createComponent(places);

    next.appear();
    places.forget(second.seat);
    places.forget(first.seat);
    expect(next.seat.misses).toBe(2);
    expect(other.seat.misses).toBe(0);

    const later = createComponent(places);

    later.appear();
    expect(later.seat.misses).toBe(0);
  });

  test("whoever stands beside it is asked all the same", () => {
    const places = new Places();
    const provider = createProvider(places);
    const [loud, quiet] = [createComponent(places), createComponent(places)];
    const { pass } = loud.seat.place;

    loud.appear();
    quiet.appear();
    loud.seat.misses = 3;
    // Both have come in one go of React.
    places.sit(quiet.seat, { ...places.take(places.renewals), pass });
    places.renew(quiet.seat, () => pass.renewal === null);
    provider.render();
    provider.render();
    provider.render();
    expect(quiet.asked).toHaveBeenCalledTimes(1);
  });

  test("whoever was there until now has not gone away for having been asked", () => {
    const places = new Places();
    const { seat, appear } = createComponent(places);
    const hide = appear();
    const next = createComponent(places);

    seat.misses = 2;
    // This is what an `Activity` does.
    hide();
    next.appear();
    places.forget(seat);
    expect(next.seat.misses).toBe(0);
  });
});
