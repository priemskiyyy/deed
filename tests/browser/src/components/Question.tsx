import { useQuestion } from "@priemskiyyy/deed-react";
import { Button } from "src/components/Button";
import { match } from "ts-pattern";

export const Question = () => {
  const question = useQuestion();

  if (question === null) {
    return null;
  }

  const about = match(question)
    .with(
      { action: "notes.archive" },
      { action: "notes.remove" },
      { action: "notes.open" },
      ({ input }) => input.note,
    )
    .with({ action: "notes.list" }, { action: "notes.find" }, () => "nothing")
    .exhaustive();

  return (
    <dialog open aria-label="question">
      <p>{`${question.title} ${about} from ${question.from}`}</p>
      <Button onPress={() => question.answer(true)}>Yes</Button>
      <Button onPress={() => question.answer(false)}>No</Button>
    </dialog>
  );
};
