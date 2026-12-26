import { useLayoutEffect } from "react";
import { usePlace } from "src/hooks/internal/usePlace";
import { Line } from "src/utils/Line";

type Listening = ConstructorParameters<typeof Line>[0];

const lines = new WeakMap<object, Line>();

const findLine = (about: object, createListening: () => Listening) => {
  const line = lines.get(about) ?? new Line(createListening());

  lines.set(about, line);

  return line;
};

/** Says something about one thing for as long as this component is there. `words` has to be the same object for as long as it says the same. */
export const useLine = (
  about: object,
  createListening: () => Listening,
  words: object,
) => {
  const { seat, place } = usePlace();
  const line = findLine(about, createListening);

  // Apart, so that nothing is missing in between when it says something else. And first, so that it also leaves when nobody could hear it.
  useLayoutEffect(
    () => () => {
      line.leave(seat);
    },
    [line, seat],
  );

  useLayoutEffect(() => {
    line.say(seat, words);
  }, [line, seat, place, words]);
};
