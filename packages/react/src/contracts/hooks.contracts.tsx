// Typechecked, never run: what the hooks accept, once an app has said which Deed it has.
import { Deed } from "@priemskiyyy/deed";
import type { Outcome } from "@priemskiyyy/deed";
import { DeedProvider } from "src/context/DeedProvider";
import { createNotes } from "src/hooks/hooks.fixture";
import type { User } from "src/hooks/hooks.fixture";
import { Button } from "src/hooks/Button.fixture";
import { useAction } from "src/hooks/useAction";
import { useDeed } from "src/hooks/useDeed";
import { useOffers } from "src/hooks/useOffers";
import { useOn } from "src/hooks/useOn";
import { useQuestion } from "src/hooks/useQuestion";
import { useSelect } from "src/hooks/useSelect";
import { useUndo } from "src/hooks/useUndo";
import { match } from "ts-pattern";
import { expectTypeOf } from "vitest";

type Id =
  | "notes.archive"
  | "notes.remove"
  | "notes.merge"
  | "notes.find"
  | "notes.open"
  | "notes.attach";

const user: User = { id: "ada", isOwner: true };
const { deed } = createNotes();

// ---- What is right.

export const Row = ({ note }: { note: string }) => {
  const deed = useDeed();
  const { notes } = deed.do;
  const { state, why, icon, title, run } = useAction(notes.archive, { note });
  const button = useAction(notes.archive);

  expectTypeOf(icon).toEqualTypeOf<string | undefined>();
  expectTypeOf(run).toEqualTypeOf<() => Promise<Outcome<void>>>();
  expectTypeOf(button.title).toEqualTypeOf<string>();

  useSelect({ note });
  useSelect({ note: null });
  useOn(notes.find, { run: () => {} });
  useOn(notes.archive, {
    choices: () => [{ id: "a", title: "A", input: { note: "1" } }],
  });

  return (
    <Button isDisabled={state !== "ready"} onPress={run}>
      {why ?? title}
    </Button>
  );
};

export const Menu = () => {
  const [offer] = useOffers();
  const last = useUndo();
  const question = useQuestion();

  expectTypeOf(offer?.action).toEqualTypeOf<Id | undefined>();
  expectTypeOf(offer?.icon).toEqualTypeOf<string | undefined>();
  expectTypeOf(last?.action).toEqualTypeOf<Id | undefined>();

  return match(question)
    .with(null, () => null)
    .with(
      { action: "notes.archive" },
      { action: "notes.remove" },
      { action: "notes.open" },
      ({ input }) => <p>{input.note}</p>,
    )
    .with({ action: "notes.attach" }, ({ input }) => <p>{input.file.name}</p>)
    .with({ action: "notes.merge" }, ({ input }) => <p>{input.notes}</p>)
    .with({ action: "notes.find" }, ({ title }) => <p>{title}</p>)
    .exhaustive();
};

export const app = (
  <DeedProvider deed={deed.for(user)}>
    <Row note="1" />
  </DeedProvider>
);

// ---- What is wrong does not compile.

export const Wrong = () => {
  const deed = useDeed();
  const { notes } = deed.do;

  // @ts-expect-error a wrong name
  useAction(notes.archive, { nota: "1" });

  // @ts-expect-error a note is a text
  useAction(notes.archive, { note: 5 });

  // @ts-expect-error nothing with a `nota` can be selected
  useSelect({ nota: "1" });

  // @ts-expect-error a component does what the action says, with what it says
  useOn(notes.archive, { run: ({ nota }) => nota });

  // @ts-expect-error a choice says everything
  useOn(notes.archive, { choices: () => [{ id: "a", title: "A", input: {} }] });

  return null;
};

export const other = (
  // @ts-expect-error another app
  <DeedProvider deed={new Deed({ actions: {} })}>
    <Wrong />
  </DeedProvider>
);
