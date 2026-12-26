import { useAction, useDeed } from "@priemskiyyy/deed-react";
import { Button } from "src/components/Button";
import { useSeen } from "src/useSeen";

type RowProps = { note: string };

export const Row = ({ note }: RowProps) => {
  const deed = useDeed();
  const { archive } = deed.do.notes;
  const { title, state, isRunning, run } = useAction(archive, { note });

  useSeen(note);

  return (
    <section aria-label={note}>
      <Button isDisabled={state !== "ready" || isRunning} onPress={run}>
        {title}
      </Button>
    </section>
  );
};
