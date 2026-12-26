import type { AnyDeed } from "src/types/AnyDeed";

/** Somebody who says yes to everything, until the function that comes back is called. */
export const answerYes = (deed: AnyDeed) => {
  const stopDrawing = deed.draw();

  const stopListening = deed.subscribe(() => {
    deed.question()?.answer(true);
  });

  return () => {
    stopListening();
    stopDrawing();
  };
};
