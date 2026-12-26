import { DeedError } from "src/DeedError";
import { Pile } from "src/internal/Pile";
import type { Actions } from "src/types/Actions";
import type { Confirm } from "src/types/Confirm";
import type { Options } from "src/types/Options";
import type { QuestionOf } from "src/types/QuestionOf";

type Question = QuestionOf<Actions>;

type Open = {
  question: Question;
  /** Only what no code answers has to be drawn. */
  isDrawn: boolean;
};

type QuestionsOptions = {
  onChange: () => void;
  report: (error: unknown) => void;
};

/** Everything that waits for a yes. Only a yes is one: a mistake, a closed page and a person who left are a no. */
export class Questions {
  #options: QuestionsOptions;
  #open = new Pile<Open>();
  #drawers = new Pile<null>();

  constructor(options: QuestionsOptions) {
    this.#options = options;
  }

  /** The one to draw now. The others wait. */
  get current() {
    return this.#listDrawn().at(0)?.question ?? null;
  }

  /** With `confirm` it is answered by code, and otherwise by whoever draws it. */
  ask(
    asked: Omit<Question, "answer">,
    signal: AbortSignal,
    confirm: Confirm | Options<Actions>["confirm"],
  ) {
    const { onChange, report } = this.#options;

    if (signal.aborted) {
      return Promise.resolve(false);
    }

    if (confirm === undefined && this.#drawers.size === 0) {
      report(
        new DeedError({
          code: "NOBODY_TO_ASK",
          message: `nobody can be asked about "${asked.action}". Mount a component with useQuestion, or give a \`confirm\`.`,
        }),
      );

      return Promise.resolve(false);
    }

    return new Promise<boolean>((resolve) => {
      // Whatever JavaScript hands over, only `true` is a yes.
      const answer = (isYes: unknown) => {
        if (!leave()) {
          return;
        }

        resolve(isYes === true);
        onChange();
      };

      const question: Question = { ...asked, answer };

      const leave = this.#open.add({
        question,
        isDrawn: confirm === undefined,
      });

      const refuse = () => {
        question.answer(false);
      };

      signal.addEventListener("abort", refuse);

      if (confirm === undefined) {
        onChange();

        return;
      }

      Promise.resolve()
        .then(() => confirm(asked))
        .then(
          (isYes) => {
            question.answer(isYes);
          },
          (error: unknown) => {
            report(error);
            refuse();
          },
        );
    });
  }

  /** For whoever draws. Once the last one is gone, the answer is no. */
  draw() {
    const leave = this.#drawers.add(null);

    return () => {
      leave();

      // React may leave and come back at once.
      setTimeout(() => {
        if (this.#drawers.size === 0) {
          this.#refuse(this.#listDrawn());
        }
      }, 0);
    };
  }

  refuseAll() {
    this.#refuse(this.#open.list());
  }

  #listDrawn() {
    return this.#open.list().filter(({ isDrawn }) => isDrawn);
  }

  #refuse(open: Open[]) {
    for (const { question } of open) {
      question.answer(false);
    }
  }
}
